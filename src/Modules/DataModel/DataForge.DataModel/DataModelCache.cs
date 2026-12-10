using DataForge.DataModel.Contracts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace DataForge.DataModel;

/// <summary>
/// In-memory snapshot of the whole data model (collections + fields + relations).
/// One EF round-trip pair per cold start instead of per relation lookup.
/// Invalidated by <see cref="Invalidate"/> after any metadata write; a generation
/// counter prevents an in-flight cold build from re-populating a stale snapshot.
/// </summary>
public sealed class DataModelCache
{
    private const string SnapshotKey = "dataforge:datamodel:snapshot";

    private readonly IMemoryCache _cache;
    private readonly SemaphoreSlim _gate = new(1, 1);
    private int _generation;

    public DataModelCache(IMemoryCache cache)
    {
        _cache = cache;
    }

    public async Task<MetadataSnapshot> GetSnapshotAsync(DataModelDbContext db)
    {
        if (_cache.TryGetValue(SnapshotKey, out MetadataSnapshot? cached) && cached is not null)
            return cached;

        await _gate.WaitAsync();
        try
        {
            if (_cache.TryGetValue(SnapshotKey, out cached) && cached is not null)
                return cached;

            var generation = Volatile.Read(ref _generation);

            var collections = await db.CollectionMetas
                .AsNoTracking()
                .Include(c => c.Fields.OrderBy(f => f.SortOrder))
                .ToListAsync();
            var relations = await db.RelationMetas
                .AsNoTracking()
                .ToListAsync();

            var snapshot = new MetadataSnapshot(collections, relations);

            // Only store if no metadata write happened while we were loading.
            if (generation == Volatile.Read(ref _generation))
                _cache.Set(SnapshotKey, snapshot, TimeSpan.FromHours(12));

            return snapshot;
        }
        finally
        {
            _gate.Release();
        }
    }

    /// <summary>Drop the snapshot after any collection/field/relation write.</summary>
    public void Invalidate()
    {
        Interlocked.Increment(ref _generation);
        _cache.Remove(SnapshotKey);
    }
}

/// <summary>Read-only metadata view shared by the room's readers and compilers.</summary>
public sealed record MetadataSnapshot(
    IReadOnlyList<CollectionMeta> Collections,
    IReadOnlyList<RelationMeta> Relations);
