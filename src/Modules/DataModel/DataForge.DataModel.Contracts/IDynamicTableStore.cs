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

    Task<Dictionary<string, object?>> InsertOneAsync(string tableName, Dictionary<string, object?> data);

    Task<Dictionary<string, object?>> UpdateOneAsync(string tableName, string id, Dictionary<string, object?> data);

    Task DeleteManyAsync(string tableName, List<string> ids);

    Task DeleteOneAsync(string tableName, string id);
}
