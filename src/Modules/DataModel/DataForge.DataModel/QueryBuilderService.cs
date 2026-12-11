using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using System.Text.Json;
using Dapper;
using DataForge.DataModel.Contracts;
using DataForge.SharedKernel;
using Npgsql;

namespace DataForge.DataModel;

public class QueryBuilderService : IDynamicTableStore
{
    private readonly string _connectionString;
    private readonly IdentifierSanitizerService _sanitizer;
    private readonly FilterSqlGenerator _filters;

    public QueryBuilderService(
        IConfiguration configuration,
        IdentifierSanitizerService sanitizer,
        FilterSqlGenerator filters)
    {
        _connectionString = configuration.GetConnectionString("DefaultConnection")!;
        _sanitizer = sanitizer;
        _filters = filters;
    }

    // ── Find Many ──────────────────────────────────────────────
    public async Task<PaginatedResult<Dictionary<string, object?>>> FindManyAsync(
        string tableName, int page, int limit,
        FilterNode? filter = null, string? search = null)
    {
        var safe = _sanitizer.Sanitize(tableName, "table name");
        limit = Math.Min(limit, 100);
        page = Math.Max(page, 1);
        var offset = (page - 1) * limit;

        var compiled = await _filters.BuildAsync(safe, filter, search);
        var where = compiled.Where is null ? string.Empty : $" WHERE {compiled.Where}";

        compiled.Parameters.Add("Limit", limit);
        compiled.Parameters.Add("Offset", offset);

        using var connection = new NpgsqlConnection(_connectionString);

        IEnumerable<dynamic> rows;
        int count;

        try
        {
            rows = await connection.QueryAsync(
                $"SELECT t.* FROM \"{safe}\" t{where} ORDER BY t.\"id\" DESC LIMIT @Limit OFFSET @Offset",
                compiled.Parameters);

            count = await connection.ExecuteScalarAsync<int>(
                $"SELECT COUNT(*) FROM \"{safe}\" t{where}",
                compiled.Parameters);
        }
        catch (PostgresException ex) when (ex.SqlState is "42703" or "22P02" or "42883")
        {
            // Undefined column / bad literal / operator mismatch → the filter is invalid,
            // not the server. Surfaces as 400 instead of a raw 500.
            throw new BadHttpRequestException($"Invalid filter: {ex.MessageText}");
        }

        var items = rows
            .Select(row => (IDictionary<string, object?>)row)
            .Select(row => row.ToDictionary(k => k.Key, k => k.Value))
            .ToList();

        return new PaginatedResult<Dictionary<string, object?>>
        {
            Items = items,
            Total = count,
            Page = page,
            Limit = limit
        };
    }

    // ── Find One ───────────────────────────────────────────────
    private static object CoerceId(string id) =>
        int.TryParse(id, out var intId) ? intId :
        Guid.TryParse(id, out var guid) ? guid :
        id;

    public async Task<Dictionary<string, object?>> FindOneAsync(string tableName, string id)
    {
        var safe = _sanitizer.Sanitize(tableName, "table name");

        using var connection = new NpgsqlConnection(_connectionString);

        var row = await connection.QueryFirstOrDefaultAsync(
            $"SELECT * FROM \"{safe}\" WHERE id = @Id",
            new { Id = CoerceId(id) });

        if (row is null)
            throw new KeyNotFoundException($"Item with id \"{id}\" not found.");

        return ((IDictionary<string, object?>)row).ToDictionary(k => k.Key, k => k.Value);
    }

    // ── Find Many by column ────────────────────────────────────
    public async Task<List<Dictionary<string, object?>>> FindManyByColumnAsync(
        string tableName, string column, IReadOnlyCollection<object> values,
        IReadOnlyCollection<string>? columns = null)
    {
        if (values.Count == 0) return [];

        var safeTable = _sanitizer.Sanitize(tableName, "table name");
        var safeColumn = _sanitizer.Sanitize(column, "column name");
        var projection = BuildProjection(columns);

        var parameters = new DynamicParameters();
        var placeholders = new List<string>();
        var i = 0;
        foreach (var value in values)
        {
            var name = "p" + i++;
            parameters.Add(name, CoerceColumnValue(safeColumn, value));
            placeholders.Add("@" + name);
        }

        using var connection = new NpgsqlConnection(_connectionString);

        var rows = await connection.QueryAsync(
            $"SELECT {projection} FROM \"{safeTable}\" WHERE \"{safeColumn}\" IN ({string.Join(", ", placeholders)})",
            parameters);

        return rows.Select<dynamic, Dictionary<string, object?>>(raw => ToRow(raw)).ToList();
    }

    // ── Find Many by column (single value) ─────────────────────
    public async Task<List<Dictionary<string, object?>>> FindManyByColumnAsync(
        string tableName, string column, object value,
        IReadOnlyCollection<string>? columns = null)
    {
        var safeTable = _sanitizer.Sanitize(tableName, "table name");
        var safeColumn = _sanitizer.Sanitize(column, "column name");
        var projection = BuildProjection(columns);

        using var connection = new NpgsqlConnection(_connectionString);

        var rows = await connection.QueryAsync(
            $"SELECT {projection} FROM \"{safeTable}\" WHERE \"{safeColumn}\" = @Value",
            new { Value = CoerceColumnValue(safeColumn, value) });

        return rows.Select<dynamic, Dictionary<string, object?>>(raw => ToRow(raw)).ToList();
    }

    // ── Find One by column ─────────────────────────────────────
    public async Task<Dictionary<string, object?>?> FindOneByColumnAsync(
        string tableName, string column, object value)
    {
        var safeTable = _sanitizer.Sanitize(tableName, "table name");
        var safeColumn = _sanitizer.Sanitize(column, "column name");

        using var connection = new NpgsqlConnection(_connectionString);

        var row = await connection.QueryFirstOrDefaultAsync(
            $"SELECT * FROM \"{safeTable}\" WHERE \"{safeColumn}\" = @Value",
            new { Value = CoerceColumnValue(safeColumn, value) });

        return row is null ? null : ToRow(row);
    }

    private string BuildProjection(IReadOnlyCollection<string>? columns) =>
        columns is null
            ? "*"
            : string.Join(", ", columns.Select(c => $"\"{_sanitizer.Sanitize(c, "column name")}\""));

    // String keys on an id column go through the same coercion as FindOneAsync /
    // UpdateOneAsync / Delete*; every other value is already typed by Npgsql.
    private static object CoerceColumnValue(string column, object value) =>
        column == "id" && value is string id ? CoerceId(id) : value;

    private static Dictionary<string, object?> ToRow(IDictionary<string, object?> row) =>
        row.ToDictionary(k => k.Key, k => ConvertJsonElement(k.Value));

    // ── Insert One ─────────────────────────────────────────────
    public async Task<Dictionary<string, object?>> InsertOneAsync(
        string tableName, Dictionary<string, object?> data)
    {
        var safe = _sanitizer.Sanitize(tableName, "table name");

        using var connection = new NpgsqlConnection(_connectionString);

        if (data.Count == 0)
        {
            var defaultRow = await connection.QueryFirstAsync(
                $"INSERT INTO \"{safe}\" DEFAULT VALUES RETURNING *");
            return ((IDictionary<string, object?>)defaultRow).ToDictionary(k => k.Key, k => k.Value);
        }

        var columns = data.Keys
            .Select(k => $"\"{_sanitizer.Sanitize(k, "field name")}\"")
            .ToList();

        var paramNames = data.Keys
            .Select(k => $"@{k}")
            .ToList();

        var sql = $"INSERT INTO \"{safe}\" ({string.Join(", ", columns)}) VALUES ({string.Join(", ", paramNames)}) RETURNING *";

        var parameters = new DynamicParameters();
        foreach (var (key, value) in data)
            parameters.Add(key, ConvertJsonElement(value));

        var row = await connection.QueryFirstAsync(sql, parameters);
        return ((IDictionary<string, object?>)row).ToDictionary(k => k.Key, k => k.Value);
    }

    // ── Update One ─────────────────────────────────────────────
    public async Task<Dictionary<string, object?>> UpdateOneAsync(
        string tableName, string id, Dictionary<string, object?> data)
    {
        var safe = _sanitizer.Sanitize(tableName, "table name");

        if (data.Count == 0)
            return await FindOneAsync(tableName, id);

        using var connection = new NpgsqlConnection(_connectionString);

        var setClauses = data.Keys
            .Select(k => $"\"{_sanitizer.Sanitize(k, "field name")}\" = @{k}")
            .ToList();

        var sql = $"UPDATE \"{safe}\" SET {string.Join(", ", setClauses)} WHERE id = @Id RETURNING *";

        var parameters = new DynamicParameters();
        foreach (var (key, value) in data)
            parameters.Add(key, ConvertJsonElement(value));
        parameters.Add("Id", CoerceId(id));

        var row = await connection.QueryFirstOrDefaultAsync(sql, parameters);

        if (row is null)
            throw new KeyNotFoundException($"Item with id \"{id}\" not found.");

        return ((IDictionary<string, object?>)row).ToDictionary(k => k.Key, k => k.Value);
    }

    // ── Delete Many ────────────────────────────────────────────
    public async Task DeleteManyAsync(string tableName, List<string> ids)
    {
        var safe = _sanitizer.Sanitize(tableName, "table name");

        using var connection = new NpgsqlConnection(_connectionString);

        if (ids.All(i => int.TryParse(i, out _)))
        {
            var intIds = ids.Select(int.Parse).ToArray();
            await connection.ExecuteAsync(
                $"DELETE FROM \"{safe}\" WHERE id = ANY(@Ids)",
                new { Ids = intIds });
        }
        else if (ids.All(i => Guid.TryParse(i, out _)))
        {
            var guidIds = ids.Select(Guid.Parse).ToArray();
            await connection.ExecuteAsync(
                $"DELETE FROM \"{safe}\" WHERE id = ANY(@Ids)",
                new { Ids = guidIds });
        }
        else
        {
            var strIds = ids.ToArray();
            await connection.ExecuteAsync(
                $"DELETE FROM \"{safe}\" WHERE id = ANY(@Ids)",
                new { Ids = strIds });
        }
    }

    // ── Delete One ─────────────────────────────────────────────
    public async Task DeleteOneAsync(string tableName, string id)
    {
        var safe = _sanitizer.Sanitize(tableName, "table name");

        using var connection = new NpgsqlConnection(_connectionString);

        await connection.ExecuteAsync(
            $"DELETE FROM \"{safe}\" WHERE id = @Id",
            new { Id = CoerceId(id) });
    }

    // ── Replace junctions ──────────────────────────────────────
    public async Task ReplaceJunctionsAsync(
        string junctionTable, string ownerColumn, object ownerId,
        string relatedColumn, IReadOnlyCollection<object> relatedIds)
    {
        var safeTable = _sanitizer.Sanitize(junctionTable, "table name");
        var safeOwner = _sanitizer.Sanitize(ownerColumn, "column name");
        var safeRelated = _sanitizer.Sanitize(relatedColumn, "column name");
        var owner = CoerceColumnValue(safeOwner, ownerId);

        using var connection = new NpgsqlConnection(_connectionString);

        await connection.ExecuteAsync(
            $"DELETE FROM \"{safeTable}\" WHERE \"{safeOwner}\" = @OwnerId",
            new { OwnerId = owner });

        foreach (var relatedId in relatedIds)
        {
            await connection.ExecuteAsync(
                $"INSERT INTO \"{safeTable}\" (\"{safeOwner}\", \"{safeRelated}\") VALUES (@OwnerId, @RelatedId)",
                new { OwnerId = owner, RelatedId = CoerceColumnValue(safeRelated, relatedId) });
        }
    }

    // ── Clear column except ────────────────────────────────────
    public async Task ClearColumnExceptAsync(
        string tableName, string column, object ownerId,
        IReadOnlyCollection<object> keepIds)
    {
        var safeTable = _sanitizer.Sanitize(tableName, "table name");
        var safeColumn = _sanitizer.Sanitize(column, "column name");
        var owner = CoerceColumnValue(safeColumn, ownerId);

        using var connection = new NpgsqlConnection(_connectionString);

        if (keepIds.Count == 0)
        {
            await connection.ExecuteAsync(
                $"UPDATE \"{safeTable}\" SET \"{safeColumn}\" = NULL WHERE \"{safeColumn}\" = @OwnerId",
                new { OwnerId = owner });
            return;
        }

        var parameters = new DynamicParameters();
        parameters.Add("OwnerId", owner);
        var placeholders = new List<string>();
        var i = 0;
        foreach (var keepId in keepIds)
        {
            var name = "k" + i++;
            parameters.Add(name, CoerceColumnValue("id", keepId));
            placeholders.Add("@" + name);
        }

        await connection.ExecuteAsync(
            $"UPDATE \"{safeTable}\" SET \"{safeColumn}\" = NULL WHERE \"{safeColumn}\" = @OwnerId AND \"id\" NOT IN ({string.Join(", ", placeholders)})",
            parameters);
    }

    // ── Set column for rows ────────────────────────────────────
    public async Task SetColumnForRowsAsync(
        string tableName, string column, object value,
        IReadOnlyCollection<object> ids)
    {
        if (ids.Count == 0) return;

        var safeTable = _sanitizer.Sanitize(tableName, "table name");
        var safeColumn = _sanitizer.Sanitize(column, "column name");

        var parameters = new DynamicParameters();
        parameters.Add("Value", CoerceColumnValue(safeColumn, value));
        var placeholders = new List<string>();
        var i = 0;
        foreach (var id in ids)
        {
            var name = "i" + i++;
            parameters.Add(name, CoerceColumnValue("id", id));
            placeholders.Add("@" + name);
        }

        using var connection = new NpgsqlConnection(_connectionString);

        await connection.ExecuteAsync(
            $"UPDATE \"{safeTable}\" SET \"{safeColumn}\" = @Value WHERE \"id\" IN ({string.Join(", ", placeholders)})",
            parameters);
    }

    private static object? ConvertJsonElement(object? value)
    {
        if (value is JsonElement je)
        {
            return je.ValueKind switch
            {
                JsonValueKind.String => je.GetString(),
                JsonValueKind.Number => je.TryGetInt64(out var l) ? l : je.GetDouble(),
                JsonValueKind.True => true,
                JsonValueKind.False => false,
                JsonValueKind.Null => null,
                _ => je.GetString()
            };
        }
        return value;
    }
}