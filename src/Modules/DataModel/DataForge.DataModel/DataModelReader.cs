using DataForge.DataModel.Contracts;

namespace DataForge.DataModel;

/// <summary>
/// DataModel room's implementation of IDataModelReader — the read-side wall
/// door other rooms use to consume metadata without touching EF internals.
/// All reads are served from the cached <see cref="MetadataSnapshot"/>.
/// </summary>
public class DataModelReader : IDataModelReader
{
    private readonly DataModelDbContext _db;
    private readonly DataModelCache _cache;

    public DataModelReader(DataModelDbContext db, DataModelCache cache)
    {
        _db = db;
        _cache = cache;
    }

    /// <summary>Full metadata snapshot (used by the room's filter compiler).</summary>
    public Task<MetadataSnapshot> GetSnapshotAsync() => _cache.GetSnapshotAsync(_db);

    public async Task<CollectionMeta?> FindCollectionByNameAsync(string name)
    {
        var snapshot = await _cache.GetSnapshotAsync(_db);
        return snapshot.Collections.FirstOrDefault(c => c.Name == name);
    }

    public async Task<CollectionMeta?> FindCollectionByTableAsync(string tableName)
    {
        var snapshot = await _cache.GetSnapshotAsync(_db);
        return snapshot.Collections.FirstOrDefault(c => c.TableName == tableName);
    }

    public async Task<List<CollectionMeta>> FindCollectionsByTablesAsync(IReadOnlyCollection<string> tableNames)
    {
        var snapshot = await _cache.GetSnapshotAsync(_db);
        return snapshot.Collections.Where(c => tableNames.Contains(c.TableName)).ToList();
    }

    public async Task<RelationMeta?> FindRelationByManyAsync(string manyCollection, string manyField)
    {
        var snapshot = await _cache.GetSnapshotAsync(_db);
        return snapshot.Relations.FirstOrDefault(r => r.ManyCollection == manyCollection && r.ManyField == manyField);
    }

    public async Task<RelationMeta?> FindRelationByOneAsync(string oneCollection, string oneField)
    {
        var snapshot = await _cache.GetSnapshotAsync(_db);
        return snapshot.Relations.FirstOrDefault(r => r.OneCollection == oneCollection && r.OneField == oneField);
    }

    public async Task<List<RelationMeta>> FindRelationsByManyAsync(string manyCollection)
    {
        var snapshot = await _cache.GetSnapshotAsync(_db);
        return snapshot.Relations.Where(r => r.ManyCollection == manyCollection).ToList();
    }

    public async Task<List<RelationMeta>> FindRelationsByOneAsync(string oneCollection)
    {
        var snapshot = await _cache.GetSnapshotAsync(_db);
        return snapshot.Relations.Where(r => r.OneCollection == oneCollection).ToList();
    }
}
