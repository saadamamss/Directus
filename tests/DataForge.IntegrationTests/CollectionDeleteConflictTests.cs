using System.Net;
using System.Text.Json;
using DataForge.IntegrationTests.Infrastructure;

namespace DataForge.IntegrationTests;

[Collection(ApiCollection.Name)]
public sealed class CollectionDeleteConflictTests
{
    private readonly ApiFixture _api;

    public CollectionDeleteConflictTests(ApiFixture api) => _api = api;

    [Fact]
    public async Task Deleting_a_referenced_collection_returns_409_and_changes_nothing()
    {
        var target = ApiTestExtensions.Unique("it_target");
        var holder = ApiTestExtensions.Unique("it_holder");

        var targetId = await _api.CreateCollectionIdAsync(target);
        var holderId = await _api.CreateCollectionIdAsync(holder);

        await _api.CreateFieldAsync(holderId, new
        {
            field = "target_ref",
            type = "BIGINT",
            meta = new { @interface = "select-dropdown-m2o" },
            relation = new { type = "m2o", relatedCollection = target }
        }, "target_ref");

        var delete = await _api.Client.DeleteAsync($"/api/v1/collections/{targetId}");

        Assert.Equal(HttpStatusCode.Conflict, delete.StatusCode);
        var body = await delete.ReadAsync();
        Assert.False(body.GetProperty("success").GetBoolean());
        var message = body.GetProperty("message").GetString()!;
        Assert.Contains($"{holder}.target_ref", message);

        // Nothing was dropped and the relation survives.
        Assert.Equal(1, await TestDatabase.CountAsync(
            "SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename = $1",
            target));
        Assert.Equal(1, await TestDatabase.CountAsync(
            "SELECT count(*) FROM relation_metas WHERE many_collection = $1",
            holder));

        // Removing the reference first unblocks the delete.
        var deleteHolder = await _api.Client.DeleteAsync($"/api/v1/collections/{holderId}");
        Assert.Equal(HttpStatusCode.OK, deleteHolder.StatusCode);

        var deleteTarget = await _api.Client.DeleteAsync($"/api/v1/collections/{targetId}");
        Assert.Equal(HttpStatusCode.OK, deleteTarget.StatusCode);
    }
}
