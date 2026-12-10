using System.Text.Json;
using DataForge.DataModel.Contracts;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Primitives;

namespace DataForge.Items;

/// <summary>
/// Parses Directus-style filter query parameters into a declarative
/// <see cref="FilterNode"/> tree. The tree crosses the room wall unchanged;
/// SQL generation happens inside the DataModel room.
///
/// Accepted forms:
///   ?filter[title][_eq]=Hello
///   ?filter[author][name][_eq]=Alice          (relation traversal, implicit _some)
///   ?filter[categories][_count][_gte]=2
///   ?filter[_or][0][title][_eq]=A&amp;filter[_or][1][title][_eq]=B
///   ?filter.author.name._eq=Alice             (dot notation)
///   ?filter={"title":{"_eq":"Hello"}}         (explicit JSON)
///
/// The parser is syntactically driven: object keys that are known operators
/// describe a column condition, any other nested object describes a relation path.
/// </summary>
public static class FilterParser
{
    private static readonly HashSet<string> FieldOperators = new(StringComparer.OrdinalIgnoreCase)
    {
        "_eq", "_neq", "_lt", "_lte", "_gt", "_gte",
        "_in", "_nin", "_null", "_nnull", "_empty", "_nempty",
        "_contains", "_ncontains", "_starts_with", "_ends_with", "_between"
    };

    /// <summary>Returns null when the request carries no filter.</summary>
    public static FilterNode? Parse(IQueryCollection query)
    {
        if (query.TryGetValue("filter", out var json) && !StringValues.IsNullOrEmpty(json))
        {
            var text = json.ToString();
            if (!string.IsNullOrWhiteSpace(text))
            {
                using var doc = JsonDocument.Parse(text);
                return FromNested(FromJson(doc.RootElement));
            }
        }

        var root = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
        var any = false;

        foreach (var (key, values) in query)
        {
            if (!key.StartsWith("filter", StringComparison.OrdinalIgnoreCase)) continue;
            if (key.Length > "filter".Length && key["filter".Length] is not ('[' or '.')) continue;

            var segments = Tokenize(key["filter".Length..]);
            if (segments.Count == 0) continue;

            any = true;
            var isList = values.Count > 1 || key.EndsWith("[]", StringComparison.Ordinal);
            object? value = isList
                ? values.Select(v => (object?)v).ToList()
                : values.ToString();

            Insert(root, segments, 0, value);
        }

        return any ? FromNested(root) : null;
    }

    // ── Query-string tokenizer ─────────────────────────────────
    private static List<string> Tokenize(string raw)
    {
        // "[title][_eq]" → title, _eq   ·   ".author.name._eq" → author, name, _eq
        var normalized = raw.Replace('[', '.').Replace(']', '.');
        return normalized
            .Split('.', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToList();
    }

    private static void Insert(Dictionary<string, object?> node, List<string> segments, int index, object? value)
    {
        var segment = segments[index];

        if (index == segments.Count - 1)
        {
            if (!node.TryGetValue(segment, out var existing))
            {
                node[segment] = value;
            }
            else if (existing is List<object?> list)
            {
                if (value is List<object?> more) list.AddRange(more);
                else list.Add(value);
            }
            else
            {
                node[segment] = value is List<object?> values
                    ? new List<object?> { existing }.Concat(values).ToList()
                    : new List<object?> { existing, value };
            }
            return;
        }

        if (node.TryGetValue(segment, out var child) && child is Dictionary<string, object?> dict)
        {
            Insert(dict, segments, index + 1, value);
            return;
        }

        var created = new Dictionary<string, object?>(StringComparer.OrdinalIgnoreCase);
        node[segment] = created;
        Insert(created, segments, index + 1, value);
    }

    // ── JSON → nested tree ─────────────────────────────────────
    private static object? FromJson(JsonElement element) => element.ValueKind switch
    {
        JsonValueKind.Object => element.EnumerateObject()
            .ToDictionary(p => p.Name, p => FromJson(p.Value), StringComparer.OrdinalIgnoreCase),
        JsonValueKind.Array => element.EnumerateArray().Select(FromJson).ToList(),
        JsonValueKind.String => element.GetString(),
        JsonValueKind.Number => element.GetRawText(),
        JsonValueKind.True => "true",
        JsonValueKind.False => "false",
        _ => null
    };

    // ── Nested tree → FilterNode ───────────────────────────────
    private static FilterNode? FromNested(object? node)
    {
        switch (node)
        {
            case Dictionary<string, object?> obj:
            {
                var children = new List<FilterNode>();

                foreach (var (key, value) in obj)
                {
                    if (key.Equals("_and", StringComparison.OrdinalIgnoreCase))
                    {
                        children.Add(new AndFilter(AsNodeList(value)));
                    }
                    else if (key.Equals("_or", StringComparison.OrdinalIgnoreCase))
                    {
                        children.Add(new OrFilter(AsNodeList(value)));
                    }
                    else
                    {
                        var child = ParseField(key, value);
                        if (child is not null) children.Add(child);
                    }
                }

                return children.Count switch
                {
                    0 => null,
                    1 => children[0],
                    _ => new AndFilter(children)
                };
            }

            case List<object?> list:
            {
                var nodes = list.Select(FromNested).Where(n => n is not null).Cast<FilterNode>().ToList();
                return nodes.Count switch
                {
                    0 => null,
                    1 => nodes[0],
                    _ => new AndFilter(nodes)
                };
            }

            default:
                return null;
        }
    }

    private static FilterNode? ParseField(string field, object? value)
    {
        if (value is not Dictionary<string, object?> nested)
        {
            // Shorthand: filter[title]=Hello → title _eq Hello
            return new FieldFilter(field, "_eq", value);
        }

        // Explicit relational operator: filter[images][_some][...] / [_none][...]
        if (nested.Count == 1)
        {
            var (onlyKey, onlyValue) = nested.First();

            if (onlyKey.Equals("_some", StringComparison.OrdinalIgnoreCase) ||
                onlyKey.Equals("_none", StringComparison.OrdinalIgnoreCase))
            {
                return new RelationFilter(
                    field,
                    onlyKey.ToLowerInvariant(),
                    FromNested(onlyValue) ?? new AndFilter([]));
            }

            if (onlyKey.Equals("_count", StringComparison.OrdinalIgnoreCase))
            {
                if (onlyValue is Dictionary<string, object?> countOps && countOps.Count == 1)
                {
                    var (countOp, countValue) = countOps.First();
                    if (long.TryParse(countValue?.ToString(), out var count))
                        return new RelationCountFilter(field, countOp.ToLowerInvariant(), count);
                }

                throw new BadHttpRequestException(
                    "_count requires exactly one comparison operator with a numeric value.");
            }
        }

        if (nested.Count > 0 && nested.Keys.All(k => k.StartsWith('_')))
        {
            // Operator map on a regular column: filter[title][_eq]=Hello
            var filters = new List<FilterNode>();

            foreach (var (op, raw) in nested)
            {
                if (!FieldOperators.Contains(op))
                    throw new BadHttpRequestException($"Invalid filter operator \"{op}\".");

                filters.Add(op.ToLowerInvariant() switch
                {
                    "_null" or "_nnull" or "_empty" or "_nempty" =>
                        new FieldFilter(field, op.ToLowerInvariant(), null),
                    "_in" or "_nin" or "_between" =>
                        new FieldFilter(field, op.ToLowerInvariant(), AsList(raw)),
                    _ => new FieldFilter(field, op.ToLowerInvariant(), raw)
                });
            }

            return filters.Count switch
            {
                0 => null,
                1 => filters[0],
                _ => new AndFilter(filters)
            };
        }

        // Nested object without an operator: relation traversal.
        return new RelationFilter(field, "_some", FromNested(nested) ?? new AndFilter([]));
    }

    private static List<FilterNode> AsNodeList(object? value)
    {
        // Numeric keys from filter[_or][0][...] → ordered children.
        if (value is Dictionary<string, object?> dict &&
            dict.Count > 0 && dict.Keys.All(k => int.TryParse(k, out _)))
        {
            return dict
                .OrderBy(kv => int.Parse(kv.Key))
                .Select(kv => FromNested(kv.Value))
                .Where(n => n is not null)
                .Cast<FilterNode>()
                .ToList();
        }

        if (value is List<object?> list)
        {
            return list.Select(FromNested).Where(n => n is not null).Cast<FilterNode>().ToList();
        }

        var single = FromNested(value);
        return single is null ? [] : [single];
    }

    /// <summary>Normalizes _in / _nin / _between values: list, comma string, or single value.</summary>
    private static List<object?> AsList(object? value)
    {
        if (value is List<object?> list) return list;
        if (value is null) return [];

        var text = value.ToString() ?? string.Empty;
        return text.Contains(',')
            ? text.Split(',', StringSplitOptions.TrimEntries).Select(v => (object?)v).ToList()
            : [value];
    }
}
