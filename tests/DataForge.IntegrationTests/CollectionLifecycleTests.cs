using System.Net;
using System.Text.Json;
using DataForge.IntegrationTests.Infrastructure;

namespace DataForge.IntegrationTests;

/// <summary>
/// Exercises the field-creation paths that emit runtime DDL, then asserts the
/// collection delete removes every owned schema artefact (m2o, o2m child FK,
/// m2m junction, file relation) and leaves the rest of the model intact.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class CollectionLifecycleTests
{
    private readonly ApiFixture _api;

    public CollectionLifecycleTests(ApiFixture api) => _api = api;

    [Fact]
    public async Task Relational_fields_create_real_schema_and_delete_cleans_everything()
    {
        var parent = ApiTestExtensions.Unique("it_parent");
        var child = ApiTestExtensions.Unique("it_child");
        var related = ApiTestExtensions.Unique("it_rel");

        var parentId = await _api.CreateCollectionIdAsync(parent);
        var childId = await _api.CreateCollectionIdAsync(child);
        var relatedId = await _api.CreateCollectionIdAsync(related);

        await _api.CreateFieldAsync(childId, new { field = "label", type = "STRING" }, "label");
        await _api.CreateFieldAsync(relatedId, new { field = "name", type = "STRING" }, "name");
        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");

        await _api.CreateFieldAsync(parentId, new
        {
            field = "children",
            type = "ALIAS",
            meta = new { @interface = "list-o2m" },
            relation = new { type = "o2m", relatedCollection = child, foreignKey = "parent_ref" }
        }, "children");

        await _api.CreateFieldAsync(parentId, new
        {
            field = "related_ref",
            type = "BIGINT",
            meta = new { @interface = "select-dropdown-m2o" },
            relation = new { type = "m2o", relatedCollection = related }
        }, "related_ref");

        await _api.CreateFieldAsync(parentId, new
        {
            field = "tags",
            type = "ALIAS",
            meta = new { @interface = "list-m2m" },
            relation = new { type = "m2m", relatedCollection = related }
        }, "tags");

        await _api.CreateFieldAsync(parentId, new
        {
            field = "cover",
            type = "UUID",
            meta = new { @interface = "image" },
            schema = new { dataType = "uuid" }
        }, "cover");

        var junction = $"{parent}_{related}";

        Assert.Equal(1, await TableExistsAsync(parent));
        Assert.Equal(1, await TableExistsAsync(junction));
        Assert.Equal(1, await ColumnExistsAsync(child, "parent_ref"));
        Assert.Equal(1, await HiddenM2oFieldExistsAsync(child, "parent_ref"));
        Assert.Equal(1, await ColumnExistsAsync(parent, "related_ref"));
        Assert.Equal(1, await ColumnExistsAsync(parent, "cover"));

        // ── Runtime behaviour: m2o FK resolves to the related row ──
        var relatedItemId = await _api.CreateItemIdAsync(related, new { name = "Related One" });
        var parentItemId = await _api.CreateItemIdAsync(parent, new
        {
            title = "Parent One",
            related_ref = relatedItemId
        });

        var single = await _api.Client.GetAsync(
            $"/api/v1/items/{parent}/{parentItemId}?fields=*.*");

        Assert.Equal(HttpStatusCode.OK, single.StatusCode);
        var item = await single.DataAsync();
        var resolved = item.GetProperty("related_ref");
        Assert.Equal(JsonValueKind.Object, resolved.ValueKind);
        Assert.Equal(relatedItemId, resolved.GetProperty("id").GetInt32());

        // ── o2m child row ──
        await _api.CreateItemIdAsync(child, new { label = "Child One", parent_ref = parentItemId });

        var list = await _api.Client.GetAsync($"/api/v1/items/{parent}?fields=*.*");
        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        var listData = await list.DataAsync();
        Assert.Equal(1, listData.GetProperty("total").GetInt32());

        Assert.True(await RelationsTouchingAsync(parent) > 0);

        // ── Delete the parent collection ──
        var delete = await _api.Client.DeleteAsync($"/api/v1/collections/{parentId}");
        Assert.Equal(HttpStatusCode.OK, delete.StatusCode);

        Assert.Equal(0, await TableExistsAsync(parent));
        Assert.Equal(0, await TableExistsAsync(junction));
        Assert.Equal(0, await RelationsTouchingAsync(parent));
        Assert.Equal(0, await ColumnExistsAsync(child, "parent_ref"));
        Assert.Equal(0, await HiddenM2oFieldExistsAsync(child, "parent_ref"));

        // The child collection and its own field survive untouched.
        Assert.Equal(1, await TableExistsAsync(child));
        Assert.Equal(1, await ColumnExistsAsync(child, "label"));
    }

    private static Task<long> TableExistsAsync(string table) =>
        TestDatabase.CountAsync(
            "SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename = $1",
            table);

    private static Task<long> ColumnExistsAsync(string table, string column) =>
        TestDatabase.CountAsync("""
            SELECT count(*)
            FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2
            """, table, column);

    private static Task<long> HiddenM2oFieldExistsAsync(string collection, string field) =>
        TestDatabase.CountAsync("""
            SELECT count(*)
            FROM field_metas f
            JOIN collection_metas c ON c."Id" = f."CollectionId"
            WHERE c."Name" = $1 AND f."Name" = $2 AND f."Special" = 'm2o' AND f."Hidden" = true
            """, collection, field);

    private static Task<long> RelationsTouchingAsync(string collection) =>
        TestDatabase.CountAsync("""
            SELECT count(*)
            FROM relation_metas
            WHERE many_collection = $1 OR one_collection = $1
            """, collection);
}
