using DataForge.DataModel;
using DataForge.SharedKernel;

namespace DataForge.DataModel.Contracts;

/// <summary>
/// Read access to collection/field/relation metadata for other rooms.
/// Implemented by the DataModel room (DataModelReader); consumers must not
/// reference the DataModel implementation assembly — this interface is the wall door.
/// </summary>
public interface IDataModelReader
{
    /// <summary>Collection by name, fields included (ordered by SortOrder). Null if not found.</summary>
    Task<CollectionMeta?> FindCollectionByNameAsync(string name);

    /// <summary>Collection by physical table name, fields included. Null if not found.</summary>
    Task<CollectionMeta?> FindCollectionByTableAsync(string tableName);

    /// <summary>Collections by physical table names, fields included (for FK target validation).</summary>
    Task<List<CollectionMeta>> FindCollectionsByTablesAsync(IReadOnlyCollection<string> tableNames);

    /// <summary>The relation owned by (manyCollection, manyField), or null.</summary>
    Task<RelationMeta?> FindRelationByManyAsync(string manyCollection, string manyField);

    /// <summary>The relation owned by (oneCollection, oneField), or null.</summary>
    Task<RelationMeta?> FindRelationByOneAsync(string oneCollection, string oneField);

    /// <summary>All relations whose many-side is the given junction/dynamic table.</summary>
    Task<List<RelationMeta>> FindRelationsByManyAsync(string manyCollection);

    /// <summary>All relations whose one-side is the given collection.</summary>
    Task<List<RelationMeta>> FindRelationsByOneAsync(string oneCollection);
}
