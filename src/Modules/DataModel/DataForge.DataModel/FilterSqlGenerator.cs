using System.Globalization;
using Dapper;
using DataForge.DataModel.Contracts;
using DataForge.SharedKernel;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace DataForge.DataModel;

/// <summary>
/// Compiles a declarative <see cref="FilterNode"/> tree into a parameterized
/// WHERE clause against a dynamic table. Relation paths become EXISTS/NOT EXISTS
/// subqueries (M2O / O2M / M2M via junction tables); _count becomes a scalar
/// subquery. Every user value travels as a Dapper parameter; every identifier
/// passes through <see cref="IdentifierSanitizerService"/> before quoting.
/// </summary>
public sealed class FilterSqlGenerator
{
    private readonly DataModelDbContext _db;
    private readonly IdentifierSanitizerService _sanitizer;

    public FilterSqlGenerator(DataModelDbContext db, IdentifierSanitizerService sanitizer)
    {
        _db = db;
        _sanitizer = sanitizer;
    }

    public async Task<FilterSqlResult> BuildAsync(string tableName, FilterNode? filter, string? search)
    {
        var collections = await _db.CollectionMetas
            .Include(c => c.Fields)
            .AsNoTracking()
            .ToListAsync();
        var relations = await _db.RelationMetas.AsNoTracking().ToListAsync();

        var compiler = new Compiler(collections, relations, _sanitizer);
        var where = compiler.Build(tableName, filter, search);
        return new FilterSqlResult(where, compiler.Parameters);
    }
}

/// <summary>Result of filter compilation: WHERE clause (null = no filter) + bound parameters.</summary>
public sealed record FilterSqlResult(string? Where, DynamicParameters Parameters);

internal sealed class Compiler
{
    private static readonly HashSet<string> ComparisonOps =
        ["_eq", "_neq", "_lt", "_lte", "_gt", "_gte"];

    private readonly Dictionary<string, CollectionMeta> _byTable;
    private readonly List<RelationMeta> _relations;
    private readonly IdentifierSanitizerService _san;

    public DynamicParameters Parameters { get; } = new();

    private int _paramCounter;
    private int _aliasCounter;

    public Compiler(
        List<CollectionMeta> collections,
        List<RelationMeta> relations,
        IdentifierSanitizerService sanitizer)
    {
        _san = sanitizer;
        _relations = relations;
        _byTable = collections
            .Where(c => !string.IsNullOrEmpty(c.TableName))
            .GroupBy(c => c.TableName, StringComparer.OrdinalIgnoreCase)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);
    }

    // ── Entry ──────────────────────────────────────────────────
    public string? Build(string tableName, FilterNode? filter, string? search)
    {
        var table = San(tableName, "table name");
        var parts = new List<string>();

        if (filter is not null)
        {
            var filterSql = BuildNode(filter, table, "t");
            if (!string.IsNullOrEmpty(filterSql))
                parts.Add($"({filterSql})");
        }

        var searchSql = BuildSearch(table, "t", search);
        if (searchSql is not null)
            parts.Add($"({searchSql})");

        return parts.Count == 0 ? null : string.Join(" AND ", parts);
    }

    // ── Node dispatch ──────────────────────────────────────────
    private string BuildNode(FilterNode node, string table, string alias) => node switch
    {
        AndFilter and => and.Children.Count == 0
            ? "TRUE"
            : string.Join(" AND ", and.Children.Select(c => $"({BuildNode(c, table, alias)})")),
        OrFilter or => or.Children.Count == 0
            ? "FALSE"
            : string.Join(" OR ", or.Children.Select(c => $"({BuildNode(c, table, alias)})")),
        FieldFilter field => BuildField(field, table, alias),
        RelationFilter relation => BuildRelation(relation, table, alias),
        RelationCountFilter count => BuildCount(count, table, alias),
        _ => throw new BadHttpRequestException("Unsupported filter node.")
    };

    // ── Leaf: column operator value ────────────────────────────
    private string BuildField(FieldFilter f, string table, string alias)
    {
        var col = San(f.Field, "field name");
        var meta = FindField(table, col);

        if (meta is null && _byTable.ContainsKey(table) && !col.Equals("id", StringComparison.OrdinalIgnoreCase))
            throw new BadHttpRequestException(
                $"Field \"{f.Field}\" does not exist in collection \"{TableToCollectionName(table)}\".");

        if (meta?.Special is "o2m" or "m2m")
            throw new BadHttpRequestException(
                $"Cannot filter relation field \"{f.Field}\" directly. Use a relation path or _count.");

        var column = $"{alias}.{Quote(col)}";
        var op = f.Operator.ToLowerInvariant();

        return op switch
        {
            "_eq" => $"{column} = {Operand(f.Value, meta)}",
            "_neq" => $"{column} <> {Operand(f.Value, meta)}",
            "_lt" => $"{column} < {Operand(f.Value, meta)}",
            "_lte" => $"{column} <= {Operand(f.Value, meta)}",
            "_gt" => $"{column} > {Operand(f.Value, meta)}",
            "_gte" => $"{column} >= {Operand(f.Value, meta)}",
            "_in" => InList(column, f.Value, meta, negate: false),
            "_nin" => InList(column, f.Value, meta, negate: true),
            "_null" => $"{column} IS NULL",
            "_nnull" => $"{column} IS NOT NULL",
            "_empty" => $"{column} = ''",
            "_nempty" => $"{column} <> ''",
            "_contains" => Like(column, f.Value, prefix: true, suffix: true, negate: false),
            "_ncontains" => Like(column, f.Value, prefix: true, suffix: true, negate: true),
            "_starts_with" => Like(column, f.Value, prefix: false, suffix: true, negate: false),
            "_ends_with" => Like(column, f.Value, prefix: true, suffix: false, negate: false),
            "_between" => Between(column, f.Value, meta),
            _ => throw new BadHttpRequestException($"Invalid filter operator \"{f.Operator}\".")
        };
    }

    private string Operand(object? value, FieldMeta? meta)
    {
        if (value is null) return "NULL";
        var name = NextParam();
        Parameters.Add(name, Coerce(value, meta));
        return $"@{name}";
    }

    private string InList(string column, object? value, FieldMeta? meta, bool negate)
    {
        var values = value is List<object> list ? list : value is null ? [] : [value];
        if (values.Count == 0)
            return negate ? "TRUE" : "FALSE";

        var placeholders = new List<string>(values.Count);
        foreach (var v in values)
        {
            var name = NextParam();
            Parameters.Add(name, Coerce(v, meta));
            placeholders.Add($"@{name}");
        }
        return $"{column} {(negate ? "NOT IN" : "IN")} ({string.Join(", ", placeholders)})";
    }

    private string Like(string column, object? value, bool prefix, bool suffix, bool negate)
    {
        var raw = value?.ToString() ?? "";
        var escaped = EscapeLike(raw);
        var pattern = (prefix ? "%" : "") + escaped + (suffix ? "%" : "");
        var name = NextParam();
        Parameters.Add(name, pattern);
        return $"{column} {(negate ? "NOT ILIKE" : "ILIKE")} @{name}";
    }

    private string Between(string column, object? value, FieldMeta? meta)
    {
        var values = value is List<object> list ? list : [];
        if (values.Count != 2)
            throw new BadHttpRequestException("_between requires exactly two values.");

        var low = NextParam();
        Parameters.Add(low, Coerce(values[0], meta));
        var high = NextParam();
        Parameters.Add(high, Coerce(values[1], meta));
        return $"{column} BETWEEN @{low} AND @{high}";
    }

    // ── Relations ──────────────────────────────────────────────
    private string BuildRelation(RelationFilter r, string table, string alias)
    {
        var relationField = San(r.Relation, "relation field");
        var special = FindField(table, relationField)?.Special;
        var fkRel = _relations.FirstOrDefault(x =>
            x.ManyCollection == table && x.ManyField == relationField);
        var oneRel = _relations.FirstOrDefault(x =>
            x.OneCollection == table && x.OneField == relationField);

        var op = r.Operator.ToLowerInvariant();
        if (op is not ("_some" or "_none"))
            throw new BadHttpRequestException($"Invalid relational operator \"{r.Operator}\".");

        var pk = PkOf(table);

        string existsSql;

        if (special is "m2m" || (oneRel is not null && string.IsNullOrEmpty(special) && fkRel is null))
        {
            // M2M through a junction table.
            var source = oneRel ?? throw new BadHttpRequestException(
                $"Relation \"{r.Relation}\" not found on \"{TableToCollectionName(table)}\".");
            var partner = _relations.FirstOrDefault(x =>
                x.ManyCollection == source.ManyCollection && x.Id != source.Id)
                ?? throw new BadHttpRequestException($"Junction for relation \"{r.Relation}\" is incomplete.");

            var junction = San(source.ManyCollection, "table name");
            var junctionField = San(source.ManyField ?? "", "column name");
            var targetField = San(partner.ManyField ?? "", "column name");
            var target = San(partner.OneCollection, "table name");
            var jAlias = "j" + NextSuffix();
            var sub = NextAlias();

            var inner = BuildNode(r.Inner, target, sub);
            existsSql =
                $"SELECT 1 FROM {Quote(junction)} {jAlias} " +
                $"JOIN {Quote(target)} {sub} ON {sub}.{Quote(PkOf(target))} = {jAlias}.{Quote(targetField)} " +
                $"WHERE {jAlias}.{Quote(junctionField)} = {alias}.{Quote(pk)} AND ({inner})";
        }
        else if (special is "o2m" || (string.IsNullOrEmpty(special) && oneRel is not null && fkRel is null))
        {
            var rel = oneRel ?? throw new BadHttpRequestException(
                $"Relation \"{r.Relation}\" not found on \"{TableToCollectionName(table)}\".");
            if (rel.ManyField is null)
                throw new BadHttpRequestException($"Relation \"{r.Relation}\" has no foreign key column.");

            var many = San(rel.ManyCollection, "table name");
            var fk = San(rel.ManyField, "column name");
            var sub = NextAlias();

            var inner = BuildNode(r.Inner, many, sub);
            existsSql =
                $"SELECT 1 FROM {Quote(many)} {sub} " +
                $"WHERE {sub}.{Quote(fk)} = {alias}.{Quote(pk)} AND ({inner})";
        }
        else
        {
            // M2O / file: FK column on this table.
            var rel = fkRel ?? throw new BadHttpRequestException(
                $"Relation \"{r.Relation}\" not found on \"{TableToCollectionName(table)}\".");

            var target = San(rel.OneCollection, "table name");
            var sub = NextAlias();

            var inner = BuildNode(r.Inner, target, sub);
            existsSql =
                $"SELECT 1 FROM {Quote(target)} {sub} " +
                $"WHERE {sub}.{Quote(PkOf(target))} = {alias}.{Quote(relationField)} AND ({inner})";
        }

        return op == "_none" ? $"NOT EXISTS ({existsSql})" : $"EXISTS ({existsSql})";
    }

    private string BuildCount(RelationCountFilter c, string table, string alias)
    {
        var relationField = San(c.Relation, "relation field");
        var special = FindField(table, relationField)?.Special;
        var oneRel = _relations.FirstOrDefault(x =>
            x.OneCollection == table && x.OneField == relationField);
        var fkRel = _relations.FirstOrDefault(x =>
            x.ManyCollection == table && x.ManyField == relationField);

        if (special is "m2o" or "file" || (special is null && fkRel is not null && oneRel is null))
            throw new BadHttpRequestException(
                $"Cannot count relation \"{c.Relation}\": _count applies to o2m / m2m fields only.");

        var pk = PkOf(table);
        string countSql;

        if (special is "m2m" or "files")
        {
            var rel = oneRel ?? throw new BadHttpRequestException(
                $"Relation \"{c.Relation}\" not found on \"{TableToCollectionName(table)}\".");
            var junction = San(rel.ManyCollection, "table name");
            var junctionField = San(rel.ManyField ?? "", "column name");
            countSql = $"(SELECT COUNT(*) FROM {Quote(junction)} c WHERE c.{Quote(junctionField)} = {alias}.{Quote(pk)})";
        }
        else
        {
            var rel = oneRel ?? throw new BadHttpRequestException(
                $"Relation \"{c.Relation}\" not found on \"{TableToCollectionName(table)}\".");
            if (rel.ManyField is null)
                throw new BadHttpRequestException($"Relation \"{c.Relation}\" has no foreign key column.");
            var many = San(rel.ManyCollection, "table name");
            var fk = San(rel.ManyField, "column name");
            countSql = $"(SELECT COUNT(*) FROM {Quote(many)} c WHERE c.{Quote(fk)} = {alias}.{Quote(pk)})";
        }

        var op = c.Operator.ToLowerInvariant();
        if (!ComparisonOps.Contains(op))
            throw new BadHttpRequestException($"Invalid _count operator \"{c.Operator}\".");

        var param = NextParam();
        Parameters.Add(param, c.Value);
        var sqlOp = op switch
        {
            "_eq" => "=",
            "_neq" => "<>",
            "_lt" => "<",
            "_lte" => "<=",
            "_gt" => ">",
            _ => ">="
        };
        return $"{countSql} {sqlOp} @{param}";
    }

    // ── Search ─────────────────────────────────────────────────
    private string? BuildSearch(string table, string alias, string? search)
    {
        if (string.IsNullOrWhiteSpace(search)) return null;
        if (!_byTable.TryGetValue(table, out var collection)) return null;

        var textFields = collection.Fields
            .Where(f => f.Type is "STRING" or "TEXT" && string.IsNullOrEmpty(f.Special))
            .Select(f => San(f.Name, "field name"))
            .Distinct()
            .ToList();

        if (textFields.Count == 0) return null;

        var name = NextParam();
        Parameters.Add(name, $"%{EscapeLike(search)}%");

        return string.Join(" OR ",
            textFields.Select(f => $"{alias}.{Quote(f)} ILIKE @{name}"));
    }

    // ── Helpers ────────────────────────────────────────────────
    private FieldMeta? FindField(string table, string field) =>
        _byTable.TryGetValue(table, out var collection)
            ? collection.Fields.FirstOrDefault(f =>
                f.Name.Equals(field, StringComparison.OrdinalIgnoreCase))
            : null;

    private string PkOf(string table) =>
        _byTable.TryGetValue(table, out var collection) && !string.IsNullOrWhiteSpace(collection.PrimaryKey)
            ? San(collection.PrimaryKey, "primary key")
            : "id";

    private string TableToCollectionName(string table) =>
        _byTable.TryGetValue(table, out var collection) ? collection.Name : table;

    private string San(string value, string what) => _san.Sanitize(value, what);

    private static string Quote(string identifier) => $"\"{identifier.Replace("\"", "\"\"")}\"";

    private string NextParam() => "f" + _paramCounter++;

    private string NextAlias() => "s" + _aliasCounter++;
    private string NextSuffix() => _aliasCounter++.ToString(CultureInfo.InvariantCulture);

    private static string EscapeLike(string value) =>
        value.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");

    private static object? Coerce(object? raw, FieldMeta? meta)
    {
        if (raw is null) return null;
        if (raw is List<object> list) return list.Select(x => Coerce(x, meta)).ToList();

        var s = raw.ToString() ?? "";
        var type = meta?.Type;

        return type switch
        {
            "INTEGER" => int.TryParse(s, out var i) ? i : raw,
            "BIGINT" => long.TryParse(s, out var l) ? l : raw,
            "FLOAT" or "DECIMAL" => decimal.TryParse(s, NumberStyles.Any, CultureInfo.InvariantCulture, out var d) ? d : raw,
            "BOOLEAN" => bool.TryParse(s, out var b) ? b : raw,
            "UUID" => Guid.TryParse(s, out var g) ? g : raw,
            "DATE" => DateOnly.TryParse(s, CultureInfo.InvariantCulture, out var date) ? date : raw,
            "STRING" or "TEXT" or "ALIAS" => s,
            _ => Heuristic(s, raw)
        };
    }

    private static object? Heuristic(string s, object? raw)
    {
        if (int.TryParse(s, NumberStyles.None, CultureInfo.InvariantCulture, out var i) && s.Length <= 9)
            return i;
        if (long.TryParse(s, NumberStyles.None, CultureInfo.InvariantCulture, out var l))
            return l;
        if (Guid.TryParse(s, out var g))
            return g;
        if (bool.TryParse(s, out var b))
            return b;
        return raw;
    }
}
