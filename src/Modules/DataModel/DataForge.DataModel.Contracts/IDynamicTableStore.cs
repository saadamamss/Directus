using DataForge.SharedKernel;

namespace DataForge.DataModel.Contracts;

/// <summary>
/// CRUD gateway to users' dynamic tables (created at runtime by DdlService).
/// Implemented by the DataModel room (QueryBuilderService); parameterized,
/// sanitized access only — no ad-hoc SQL across the wall.
/// </summary>
public interface IDynamicTableStore
{
    Task<PaginatedResult<Dictionary<string, object?>>> FindManyAsync(
        string tableName, int page, int limit,
        FilterNode? filter = null, string? search = null);

    Task<Dictionary<string, object?>> FindOneAsync(string tableName, string id);

    /// <summary>
    /// Rows whose <paramref name="column"/> is one of <paramref name="values"/>, unordered.
    /// <paramref name="columns"/> null means every column; otherwise the projection is
    /// exactly those columns. Empty <paramref name="values"/> returns an empty list
    /// without querying.
    /// </summary>
    Task<List<Dictionary<string, object?>>> FindManyByColumnAsync(
        string tableName, string column, IReadOnlyCollection<object> values,
        IReadOnlyCollection<string>? columns = null);

    /// <summary>
    /// Rows whose <paramref name="column"/> equals <paramref name="value"/>, unordered.
    /// <paramref name="columns"/> null means every column.
    /// </summary>
    Task<List<Dictionary<string, object?>>> FindManyByColumnAsync(
        string tableName, string column, object value,
        IReadOnlyCollection<string>? columns = null);

    /// <summary>
    /// First row whose <paramref name="column"/> equals <paramref name="value"/>, or
    /// null when no row matches.
    /// </summary>
    Task<Dictionary<string, object?>?> FindOneByColumnAsync(
        string tableName, string column, object value);

    Task<Dictionary<string, object?>> InsertOneAsync(string tableName, Dictionary<string, object?> data);

    Task<Dictionary<string, object?>> UpdateOneAsync(string tableName, string id, Dictionary<string, object?> data);

    Task DeleteManyAsync(string tableName, List<string> ids);

    Task DeleteOneAsync(string tableName, string id);
}
