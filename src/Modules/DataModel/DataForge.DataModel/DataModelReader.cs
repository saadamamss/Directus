using DataForge.DataModel.Contracts;
using Microsoft.EntityFrameworkCore;

namespace DataForge.DataModel;

/// <summary>
/// DataModel room's implementation of IDataModelReader — the read-side wall
/// door other rooms use to consume metadata without touching EF internals.
/// </summary>
public class DataModelReader : IDataModelReader
{
    private readonly DataModelDbContext _db;

    public DataModelReader(DataModelDbContext db)
    {
        _db = db;
    }

    public Task<CollectionMeta?> FindCollectionByNameAsync(string name) =>
        _db.CollectionMetas
            .Include(c => c.Fields.OrderBy(f => f.SortOrder))
            .FirstOrDefaultAsync(c => c.Name == name);

    public Task<CollectionMeta?> FindCollectionByTableAsync(string tableName) =>
        _db.CollectionMetas
            .Include(c => c.Fields)
            .FirstOrDefaultAsync(c => c.TableName == tableName);

    public Task<List<CollectionMeta>> FindCollectionsByTablesAsync(IReadOnlyCollection<string> tableNames) =>
        _db.CollectionMetas
            .Where(c => tableNames.Contains(c.TableName))
            .Include(c => c.Fields)
            .ToListAsync();

    public Task<RelationMeta?> FindRelationByManyAsync(string manyCollection, string manyField) =>
        _db.RelationMetas
            .FirstOrDefaultAsync(r => r.ManyCollection == manyCollection && r.ManyField == manyField);

    public Task<RelationMeta?> FindRelationByOneAsync(string oneCollection, string oneField) =>
        _db.RelationMetas
            .FirstOrDefaultAsync(r => r.OneCollection == oneCollection && r.OneField == oneField);

    public Task<List<RelationMeta>> FindRelationsByManyAsync(string manyCollection) =>
        _db.RelationMetas
            .Where(r => r.ManyCollection == manyCollection)
            .ToListAsync();

    public Task<List<RelationMeta>> FindRelationsByOneAsync(string oneCollection) =>
        _db.RelationMetas
            .Where(r => r.OneCollection == oneCollection)
            .ToListAsync();
}
