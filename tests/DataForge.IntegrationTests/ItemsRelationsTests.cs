using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using DataForge.IntegrationTests.Infrastructure;

namespace DataForge.IntegrationTests;

/// <summary>
/// Characterization of relation resolution in <c>ItemsService</c> — the payload
/// shape at each depth, the o2m attach/detach path, m2m junction replacement and
/// the batched list path. These tests pin today's behaviour before the raw
/// <c>NpgsqlConnection</c> read sites move behind <c>IDynamicTableStore</c>.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class ItemsRelationsTests
{
    private readonly ApiFixture _api;

    public ItemsRelationsTests(ApiFixture api) => _api = api;

    // ── m2o ────────────────────────────────────────────────────────────────

    [Fact]
    public async Task M2o_returns_raw_fk_at_depth_0_and_object_at_depth_1()
    {
        var parent = ApiTestExtensions.Unique("itm2o_p");
        var related = ApiTestExtensions.Unique("itm2o_r");

        var parentId = await _api.CreateCollectionIdAsync(parent);
        var relatedId = await _api.CreateCollectionIdAsync(related);

        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(relatedId, new { field = "name", type = "STRING" }, "name");
        await _api.CreateFieldAsync(parentId, new
        {
            field = "related_ref",
            type = "BIGINT",
            meta = new { @interface = "select-dropdown-m2o" },
            relation = new { type = "m2o", relatedCollection = related }
        }, "related_ref");

        var relatedItem = await _api.CreateItemIdAsync(related, new { name = "Related One" });
        var parentItem = await _api.CreateItemIdAsync(parent, new
        {
            title = "Parent One",
            related_ref = relatedItem
        });

        // Depth 0 (no `fields`): the FK column is returned untouched.
        var flat = await _api.Client.GetAsync($"/api/v1/items/{parent}/{parentItem}");
        Assert.Equal(HttpStatusCode.OK, flat.StatusCode);
        var flatRef = (await flat.DataAsync()).GetProperty("related_ref");
        Assert.Equal(JsonValueKind.Number, flatRef.ValueKind);
        Assert.Equal(relatedItem, flatRef.GetInt32());

        // Depth 1 (`*.*`): the FK is replaced by the related row.
        var deep = await _api.Client.GetAsync($"/api/v1/items/{parent}/{parentItem}?fields=*.*");
        Assert.Equal(HttpStatusCode.OK, deep.StatusCode);
        var deepRef = (await deep.DataAsync()).GetProperty("related_ref");
        Assert.Equal(JsonValueKind.Object, deepRef.ValueKind);
        Assert.Equal(relatedItem, deepRef.GetProperty("id").GetInt32());
        Assert.Equal("Related One", deepRef.GetProperty("name").GetString());
    }

    /// <summary>
    /// Today's depth semantics: only m2m junction FKs are expanded at depth 2 —
    /// a global <c>*.*.*</c> does not recurse into a related row's own m2o.
    /// </summary>
    [Fact]
    public async Task M2o_nested_inside_a_related_row_stays_flat_even_at_depth_2()
    {
        var owner = ApiTestExtensions.Unique("itm2n_o");
        var related = ApiTestExtensions.Unique("itm2n_r");
        var parent = ApiTestExtensions.Unique("itm2n_p");

        var ownerId = await _api.CreateCollectionIdAsync(owner);
        var relatedId = await _api.CreateCollectionIdAsync(related);
        var parentId = await _api.CreateCollectionIdAsync(parent);

        await _api.CreateFieldAsync(ownerId, new { field = "name", type = "STRING" }, "name");
        await _api.CreateFieldAsync(relatedId, new { field = "name", type = "STRING" }, "name");
        await _api.CreateFieldAsync(relatedId, new
        {
            field = "owner_ref",
            type = "BIGINT",
            meta = new { @interface = "select-dropdown-m2o" },
            relation = new { type = "m2o", relatedCollection = owner }
        }, "owner_ref");
        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(parentId, new
        {
            field = "related_ref",
            type = "BIGINT",
            meta = new { @interface = "select-dropdown-m2o" },
            relation = new { type = "m2o", relatedCollection = related }
        }, "related_ref");

        var ownerItem = await _api.CreateItemIdAsync(owner, new { name = "Owner" });
        var relatedItem = await _api.CreateItemIdAsync(related, new
        {
            name = "Middle",
            owner_ref = ownerItem
        });
        var parentItem = await _api.CreateItemIdAsync(parent, new
        {
            title = "Top",
            related_ref = relatedItem
        });

        foreach (var fields in new[] { "*.*", "*.*.*" })
        {
            var response = await _api.Client.GetAsync(
                $"/api/v1/items/{parent}/{parentItem}?fields={fields}");
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);

            var refObject = (await response.DataAsync()).GetProperty("related_ref");
            Assert.Equal(JsonValueKind.Object, refObject.ValueKind);
            Assert.Equal(relatedItem, refObject.GetProperty("id").GetInt32());

            var nestedFk = refObject.GetProperty("owner_ref");
            Assert.Equal(JsonValueKind.Number, nestedFk.ValueKind);
            Assert.Equal(ownerItem, nestedFk.GetInt32());
        }
    }

    // ── o2m ────────────────────────────────────────────────────────────────

    [Fact]
    public async Task O2m_attaches_children_and_nulls_the_dropped_one()
    {
        var parent = ApiTestExtensions.Unique("ito2m_p");
        var child = ApiTestExtensions.Unique("ito2m_c");

        var parentId = await _api.CreateCollectionIdAsync(parent);
        var childId = await _api.CreateCollectionIdAsync(child);

        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(childId, new { field = "label", type = "STRING" }, "label");
        await _api.CreateFieldAsync(parentId, new
        {
            field = "children",
            type = "ALIAS",
            meta = new { @interface = "list-o2m" },
            relation = new { type = "o2m", relatedCollection = child, foreignKey = "parent_ref" }
        }, "children");

        var firstChild = await _api.CreateItemIdAsync(child, new { label = "Child One" });
        var secondChild = await _api.CreateItemIdAsync(child, new { label = "Child Two" });
        var parentItem = await _api.CreateItemIdAsync(parent, new
        {
            title = "Parent One",
            children = new[] { firstChild, secondChild }
        });

        // Depth 0: flat child ids.
        var flat = await _api.Client.GetAsync($"/api/v1/items/{parent}/{parentItem}");
        Assert.Equal(HttpStatusCode.OK, flat.StatusCode);
        var flatChildren = (await flat.DataAsync()).GetProperty("children");
        Assert.Equal(JsonValueKind.Array, flatChildren.ValueKind);
        Assert.Equal(
            new HashSet<int> { firstChild, secondChild },
            IntValues(flatChildren));

        // Depth 1: both children as objects.
        var deep = await _api.Client.GetAsync($"/api/v1/items/{parent}/{parentItem}?fields=*.*");
        Assert.Equal(HttpStatusCode.OK, deep.StatusCode);
        var deepChildren = (await deep.DataAsync()).GetProperty("children");
        Assert.Equal(2, deepChildren.GetArrayLength());
        Assert.Equal(
            new HashSet<int> { firstChild, secondChild },
            deepChildren.EnumerateArray().Select(c => c.GetProperty("id").GetInt32()).ToHashSet());
        Assert.All(deepChildren.EnumerateArray(), c =>
            Assert.Equal(JsonValueKind.String, c.GetProperty("label").ValueKind));

        // Replace with a subset → the dropped child's FK is cleared.
        var patch = await _api.Client.PatchAsJsonAsync(
            $"/api/v1/items/{parent}/{parentItem}", new { children = new[] { firstChild } });
        Assert.Equal(HttpStatusCode.OK, patch.StatusCode);

        var afterPatch = await _api.Client.GetAsync($"/api/v1/items/{parent}/{parentItem}?fields=*.*");
        var afterChildren = (await afterPatch.DataAsync()).GetProperty("children");
        Assert.Equal(1, afterChildren.GetArrayLength());
        Assert.Equal(firstChild, afterChildren[0].GetProperty("id").GetInt32());

        Assert.Equal(1, await TestDatabase.CountAsync(
            $"""SELECT count(*) FROM "{child}" WHERE "id" = $1 AND "parent_ref" = $2""",
            firstChild, parentItem));
        Assert.Equal(1, await TestDatabase.CountAsync(
            $"""SELECT count(*) FROM "{child}" WHERE "id" = $1 AND "parent_ref" IS NULL""",
            secondChild));
    }

    [Fact]
    public async Task O2m_batch_resolution_keeps_children_with_their_own_parent()
    {
        var parent = ApiTestExtensions.Unique("ito2b_p");
        var child = ApiTestExtensions.Unique("ito2b_c");

        var parentId = await _api.CreateCollectionIdAsync(parent);
        var childId = await _api.CreateCollectionIdAsync(child);

        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(childId, new { field = "label", type = "STRING" }, "label");
        await _api.CreateFieldAsync(parentId, new
        {
            field = "children",
            type = "ALIAS",
            meta = new { @interface = "list-o2m" },
            relation = new { type = "o2m", relatedCollection = child, foreignKey = "parent_ref" }
        }, "children");

        var alphaOne = await _api.CreateItemIdAsync(child, new { label = "Alpha One" });
        var alphaTwo = await _api.CreateItemIdAsync(child, new { label = "Alpha Two" });
        var betaOne = await _api.CreateItemIdAsync(child, new { label = "Beta One" });

        var alpha = await _api.CreateItemIdAsync(parent, new
        {
            title = "Alpha",
            children = new[] { alphaOne, alphaTwo }
        });
        var beta = await _api.CreateItemIdAsync(parent, new
        {
            title = "Beta",
            children = new[] { betaOne }
        });

        // One list read reaches every parent — this is the batched BatchO2M path.
        var list = await _api.Client.GetAsync($"/api/v1/items/{parent}?fields=*.*");
        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        var items = (await list.DataAsync()).GetProperty("items");
        Assert.Equal(2, items.GetArrayLength());

        var byId = items.EnumerateArray().ToDictionary(i => i.GetProperty("id").GetInt32());

        var alphaChildren = byId[alpha].GetProperty("children");
        Assert.Equal(2, alphaChildren.GetArrayLength());
        Assert.Equal(
            new HashSet<int> { alphaOne, alphaTwo },
            alphaChildren.EnumerateArray().Select(c => c.GetProperty("id").GetInt32()).ToHashSet());

        var betaChildren = byId[beta].GetProperty("children");
        Assert.Equal(1, betaChildren.GetArrayLength());
        Assert.Equal(betaOne, betaChildren[0].GetProperty("id").GetInt32());
    }

    /// <summary>
    /// Detaching o2m children is scoped to the owner being saved: clearing the
    /// dropped children of parent A must not touch parent B's children.
    /// </summary>
    [Fact]
    public async Task O2m_detach_only_clears_children_of_the_saved_parent()
    {
        var parent = ApiTestExtensions.Unique("ito2s_p");
        var child = ApiTestExtensions.Unique("ito2s_c");

        var parentId = await _api.CreateCollectionIdAsync(parent);
        var childId = await _api.CreateCollectionIdAsync(child);

        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(childId, new { field = "label", type = "STRING" }, "label");
        await _api.CreateFieldAsync(parentId, new
        {
            field = "children",
            type = "ALIAS",
            meta = new { @interface = "list-o2m" },
            relation = new { type = "o2m", relatedCollection = child, foreignKey = "parent_ref" }
        }, "children");

        var alphaKeep = await _api.CreateItemIdAsync(child, new { label = "Alpha Keep" });
        var alphaDrop = await _api.CreateItemIdAsync(child, new { label = "Alpha Drop" });
        var betaOne = await _api.CreateItemIdAsync(child, new { label = "Beta One" });
        var betaTwo = await _api.CreateItemIdAsync(child, new { label = "Beta Two" });

        var alpha = await _api.CreateItemIdAsync(parent, new
        {
            title = "Alpha",
            children = new[] { alphaKeep, alphaDrop }
        });
        var beta = await _api.CreateItemIdAsync(parent, new
        {
            title = "Beta",
            children = new[] { betaOne, betaTwo }
        });

        // Detach alphaDrop by saving parent A with only alphaKeep.
        var patch = await _api.Client.PatchAsJsonAsync(
            $"/api/v1/items/{parent}/{alpha}", new { children = new[] { alphaKeep } });
        Assert.Equal(HttpStatusCode.OK, patch.StatusCode);

        Assert.Equal(1, await TestDatabase.CountAsync(
            $"""SELECT count(*) FROM "{child}" WHERE "id" = $1 AND "parent_ref" = $2""",
            alphaKeep, alpha));
        Assert.Equal(1, await TestDatabase.CountAsync(
            $"""SELECT count(*) FROM "{child}" WHERE "id" = $1 AND "parent_ref" IS NULL""",
            alphaDrop));

        // Parent B's children are untouched by parent A's save.
        Assert.Equal(1, await TestDatabase.CountAsync(
            $"""SELECT count(*) FROM "{child}" WHERE "id" = $1 AND "parent_ref" = $2""",
            betaOne, beta));
        Assert.Equal(1, await TestDatabase.CountAsync(
            $"""SELECT count(*) FROM "{child}" WHERE "id" = $1 AND "parent_ref" = $2""",
            betaTwo, beta));

        var betaRead = await _api.Client.GetAsync($"/api/v1/items/{parent}/{beta}?fields=*.*");
        Assert.Equal(HttpStatusCode.OK, betaRead.StatusCode);
        var betaChildren = (await betaRead.DataAsync()).GetProperty("children");
        Assert.Equal(2, betaChildren.GetArrayLength());
        Assert.Equal(
            new HashSet<int> { betaOne, betaTwo },
            betaChildren.EnumerateArray().Select(c => c.GetProperty("id").GetInt32()).ToHashSet());
    }

    // ── m2m ────────────────────────────────────────────────────────────────

    [Fact]
    public async Task M2m_depth_1_returns_junction_rows_for_every_related_id()
    {
        var parent = ApiTestExtensions.Unique("itm2m_p");
        var related = ApiTestExtensions.Unique("itm2m_r");
        var junction = $"{parent}_{related}";

        var parentId = await _api.CreateCollectionIdAsync(parent);
        var relatedId = await _api.CreateCollectionIdAsync(related);

        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(relatedId, new { field = "name", type = "STRING" }, "name");
        await _api.CreateFieldAsync(parentId, new
        {
            field = "tags",
            type = "ALIAS",
            meta = new { @interface = "list-m2m" },
            relation = new { type = "m2m", relatedCollection = related }
        }, "tags");

        var first = await _api.CreateItemIdAsync(related, new { name = "First" });
        var second = await _api.CreateItemIdAsync(related, new { name = "Second" });
        var parentItem = await _api.CreateItemIdAsync(parent, new
        {
            title = "Parent One",
            tags = new[] { first, second }
        });

        var response = await _api.Client.GetAsync($"/api/v1/items/{parent}/{parentItem}?fields=*.*");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var tags = (await response.DataAsync()).GetProperty("tags");

        Assert.Equal(2, tags.GetArrayLength());
        Assert.All(tags.EnumerateArray(), row =>
            Assert.Equal(JsonValueKind.Object, row.ValueKind));

        Assert.Equal(
            new HashSet<int> { first, second },
            ColumnValues(tags, $"{related}_id"));

        Assert.Equal(2, await TestDatabase.CountAsync($"SELECT count(*) FROM \"{junction}\""));
    }

    [Fact]
    public async Task M2m_update_rewrites_the_junction_and_an_empty_list_clears_it()
    {
        var parent = ApiTestExtensions.Unique("itm2r_p");
        var related = ApiTestExtensions.Unique("itm2r_r");
        var junction = $"{parent}_{related}";

        var parentId = await _api.CreateCollectionIdAsync(parent);
        var relatedId = await _api.CreateCollectionIdAsync(related);

        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(relatedId, new { field = "name", type = "STRING" }, "name");
        await _api.CreateFieldAsync(parentId, new
        {
            field = "tags",
            type = "ALIAS",
            meta = new { @interface = "list-m2m" },
            relation = new { type = "m2m", relatedCollection = related }
        }, "tags");

        var keep = await _api.CreateItemIdAsync(related, new { name = "Keep" });
        var drop = await _api.CreateItemIdAsync(related, new { name = "Drop" });
        var parentItem = await _api.CreateItemIdAsync(parent, new
        {
            title = "Parent One",
            tags = new[] { keep, drop }
        });

        Assert.Equal(2, await TestDatabase.CountAsync($"SELECT count(*) FROM \"{junction}\""));

        var shrink = await _api.Client.PatchAsJsonAsync(
            $"/api/v1/items/{parent}/{parentItem}", new { tags = new[] { keep } });
        Assert.Equal(HttpStatusCode.OK, shrink.StatusCode);
        Assert.Equal(1, await TestDatabase.CountAsync($"SELECT count(*) FROM \"{junction}\""));

        var afterShrink = await _api.Client.GetAsync(
            $"/api/v1/items/{parent}/{parentItem}?fields=*.*");
        var shrinkTags = (await afterShrink.DataAsync()).GetProperty("tags");
        Assert.Equal(1, shrinkTags.GetArrayLength());
        Assert.Equal(new HashSet<int> { keep }, ColumnValues(shrinkTags, $"{related}_id"));
        Assert.DoesNotContain(drop, ColumnValues(shrinkTags, $"{related}_id"));

        var clear = await _api.Client.PatchAsJsonAsync(
            $"/api/v1/items/{parent}/{parentItem}", new { tags = Array.Empty<int>() });
        Assert.Equal(HttpStatusCode.OK, clear.StatusCode);
        Assert.Equal(0, await TestDatabase.CountAsync($"SELECT count(*) FROM \"{junction}\""));

        var afterClear = await _api.Client.GetAsync(
            $"/api/v1/items/{parent}/{parentItem}?fields=*.*");
        var clearedTags = (await afterClear.DataAsync()).GetProperty("tags");
        Assert.Equal(JsonValueKind.Array, clearedTags.ValueKind);
        Assert.Equal(0, clearedTags.GetArrayLength());
    }

    [Fact]
    public async Task M2m_batch_resolution_does_not_cross_contaminate_parents()
    {
        var parent = ApiTestExtensions.Unique("itm2x_p");
        var related = ApiTestExtensions.Unique("itm2x_r");
        var junction = $"{parent}_{related}";

        var parentId = await _api.CreateCollectionIdAsync(parent);
        var relatedId = await _api.CreateCollectionIdAsync(related);

        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(relatedId, new { field = "name", type = "STRING" }, "name");
        await _api.CreateFieldAsync(parentId, new
        {
            field = "tags",
            type = "ALIAS",
            meta = new { @interface = "list-m2m" },
            relation = new { type = "m2m", relatedCollection = related }
        }, "tags");

        var shared = await _api.CreateItemIdAsync(related, new { name = "Shared" });
        var alphaOnly = await _api.CreateItemIdAsync(related, new { name = "Alpha Only" });
        var betaOnly = await _api.CreateItemIdAsync(related, new { name = "Beta Only" });

        var alpha = await _api.CreateItemIdAsync(parent, new
        {
            title = "Alpha",
            tags = new[] { shared, alphaOnly }
        });
        var beta = await _api.CreateItemIdAsync(parent, new
        {
            title = "Beta",
            tags = new[] { shared, betaOnly }
        });

        var list = await _api.Client.GetAsync($"/api/v1/items/{parent}?fields=*.*");
        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        var byId = (await list.DataAsync()).GetProperty("items")
            .EnumerateArray()
            .ToDictionary(i => i.GetProperty("id").GetInt32());

        var relatedColumn = $"{related}_id";
        var alphaTags = byId[alpha].GetProperty("tags");
        var betaTags = byId[beta].GetProperty("tags");
        Assert.Equal(2, alphaTags.GetArrayLength());
        Assert.Equal(2, betaTags.GetArrayLength());

        Assert.Equal(
            new HashSet<int> { shared, alphaOnly },
            ColumnValues(alphaTags, relatedColumn));
        Assert.Equal(
            new HashSet<int> { shared, betaOnly },
            ColumnValues(betaTags, relatedColumn));

        Assert.Equal(4, await TestDatabase.CountAsync($"SELECT count(*) FROM \"{junction}\""));
    }

    [Fact]
    public async Task M2m_depth_2_expands_junction_fks_that_depth_1_leaves_flat()
    {
        var parent = ApiTestExtensions.Unique("itdp2_p");
        var related = ApiTestExtensions.Unique("itdp2_r");

        var parentId = await _api.CreateCollectionIdAsync(parent);
        var relatedId = await _api.CreateCollectionIdAsync(related);

        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(relatedId, new { field = "name", type = "STRING" }, "name");
        await _api.CreateFieldAsync(parentId, new
        {
            field = "tags",
            type = "ALIAS",
            meta = new { @interface = "list-m2m" },
            relation = new { type = "m2m", relatedCollection = related }
        }, "tags");

        var red = await _api.CreateItemIdAsync(related, new { name = "Red" });
        var blue = await _api.CreateItemIdAsync(related, new { name = "Blue" });
        var parentItem = await _api.CreateItemIdAsync(parent, new
        {
            title = "Parent One",
            tags = new[] { red, blue }
        });

        // Depth 1: junction rows, every value still a scalar.
        var shallow = await _api.Client.GetAsync($"/api/v1/items/{parent}/{parentItem}?fields=*.*");
        Assert.Equal(HttpStatusCode.OK, shallow.StatusCode);
        var shallowTags = (await shallow.DataAsync()).GetProperty("tags");
        Assert.Equal(2, shallowTags.GetArrayLength());
        Assert.All(shallowTags.EnumerateArray(), row =>
            Assert.Empty(ObjectValues(row)));

        // Depth 2: both junction FKs become the rows they point at.
        var deep = await _api.Client.GetAsync(
            $"/api/v1/items/{parent}/{parentItem}?fields=*.*.*");
        Assert.Equal(HttpStatusCode.OK, deep.StatusCode);
        var deepTags = (await deep.DataAsync()).GetProperty("tags");
        Assert.Equal(2, deepTags.GetArrayLength());

        Assert.All(deepTags.EnumerateArray(), row =>
        {
            var relatedRow = row.GetProperty($"{related}_id");
            Assert.Equal(JsonValueKind.Object, relatedRow.ValueKind);

            var parentRow = row.GetProperty($"{parent}_id");
            Assert.Equal(JsonValueKind.Object, parentRow.ValueKind);
            Assert.Equal(parentItem, parentRow.GetProperty("id").GetInt32());
        });

        var expandedNames = deepTags.EnumerateArray()
            .Select(row => row.GetProperty($"{related}_id").GetProperty("name").GetString())
            .ToHashSet();
        Assert.Equal(new HashSet<string?> { "Red", "Blue" }, expandedNames);
    }

    // ── atomicity (ISS-022) ────────────────────────────────────────────────

    /// <summary>
    /// A failing insert in the middle of an m2m replace must roll the whole
    /// operation back: the delete is undone and the previous junction rows survive.
    /// The bogus related id has no row, so the junction FK rejects it.
    /// </summary>
    [Fact]
    public async Task M2m_replace_rolls_back_when_a_related_id_does_not_exist()
    {
        var parent = ApiTestExtensions.Unique("itm2rb_p");
        var related = ApiTestExtensions.Unique("itm2rb_r");
        var junction = $"{parent}_{related}";

        var parentId = await _api.CreateCollectionIdAsync(parent);
        var relatedId = await _api.CreateCollectionIdAsync(related);

        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(relatedId, new { field = "name", type = "STRING" }, "name");
        await _api.CreateFieldAsync(parentId, new
        {
            field = "tags",
            type = "ALIAS",
            meta = new { @interface = "list-m2m" },
            relation = new { type = "m2m", relatedCollection = related }
        }, "tags");

        var first = await _api.CreateItemIdAsync(related, new { name = "First" });
        var second = await _api.CreateItemIdAsync(related, new { name = "Second" });
        var parentItem = await _api.CreateItemIdAsync(parent, new
        {
            title = "Parent One",
            tags = new[] { first, second }
        });

        Assert.Equal(2, await TestDatabase.CountAsync($"SELECT count(*) FROM \"{junction}\""));

        // No such related row → the second INSERT violates the junction FK.
        const int bogus = 2_000_000_000;
        Assert.Equal(0, await TestDatabase.CountAsync(
            $"SELECT count(*) FROM \"{related}\" WHERE \"id\" = $1", bogus));

        var patch = await _api.Client.PatchAsJsonAsync(
            $"/api/v1/items/{parent}/{parentItem}", new { tags = new[] { first, bogus } });
        Assert.False(patch.IsSuccessStatusCode);

        // Rolled back: exactly the original two rows, nothing half-written.
        Assert.Equal(2, await TestDatabase.CountAsync($"SELECT count(*) FROM \"{junction}\""));
        Assert.Equal(1, await TestDatabase.CountAsync(
            $"SELECT count(*) FROM \"{junction}\" WHERE \"{related}_id\" = $1", first));
        Assert.Equal(1, await TestDatabase.CountAsync(
            $"SELECT count(*) FROM \"{junction}\" WHERE \"{related}_id\" = $1", second));
    }

    /// <summary>
    /// A failing attach in the o2m replace must roll back the detach too. The
    /// test-only CHECK lets NULL through but forbids the owner id, so the clear
    /// step succeeds and the set step fails — without a transaction the dropped
    /// child would stay detached.
    /// </summary>
    [Fact]
    public async Task O2m_replace_rolls_back_when_the_attach_step_fails()
    {
        var parent = ApiTestExtensions.Unique("ito2rb_p");
        var child = ApiTestExtensions.Unique("ito2rb_c");

        var parentId = await _api.CreateCollectionIdAsync(parent);
        var childId = await _api.CreateCollectionIdAsync(child);

        await _api.CreateFieldAsync(parentId, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(childId, new { field = "label", type = "STRING" }, "label");
        await _api.CreateFieldAsync(parentId, new
        {
            field = "children",
            type = "ALIAS",
            meta = new { @interface = "list-o2m" },
            relation = new { type = "o2m", relatedCollection = child, foreignKey = "parent_ref" }
        }, "children");

        var firstChild = await _api.CreateItemIdAsync(child, new { label = "Child One" });
        var secondChild = await _api.CreateItemIdAsync(child, new { label = "Child Two" });
        var parentItem = await _api.CreateItemIdAsync(parent, new
        {
            title = "Parent One",
            children = new[] { firstChild, secondChild }
        });

        // Test-only constraint: the FK may be NULL, but must never point at this parent.
        // NOT VALID skips the initial check of the rows that already point at it.
        await TestDatabase.ExecuteAsync(
            $"""ALTER TABLE "{child}" ADD CONSTRAINT "{child}_no_reattach" CHECK ("parent_ref" IS DISTINCT FROM {parentItem}) NOT VALID""");

        var patch = await _api.Client.PatchAsJsonAsync(
            $"/api/v1/items/{parent}/{parentItem}", new { children = new[] { firstChild } });
        Assert.False(patch.IsSuccessStatusCode);

        // Rolled back: the clear step's NULLs are undone, both children still point at the parent.
        Assert.Equal(1, await TestDatabase.CountAsync(
            $"""SELECT count(*) FROM "{child}" WHERE "id" = $1 AND "parent_ref" = $2""",
            firstChild, parentItem));
        Assert.Equal(1, await TestDatabase.CountAsync(
            $"""SELECT count(*) FROM "{child}" WHERE "id" = $1 AND "parent_ref" = $2""",
            secondChild, parentItem));
    }

    // ── helpers ────────────────────────────────────────────────────────────

    /// <summary>One junction FK column across an array of junction rows.</summary>
    private static HashSet<int> ColumnValues(JsonElement array, string column) =>
        array.EnumerateArray()
            .Select(row => row.GetProperty(column).GetInt32())
            .ToHashSet();

    /// <summary>Nested objects carried by one row (expanded FK columns).</summary>
    private static IEnumerable<JsonElement> ObjectValues(JsonElement row) =>
        row.EnumerateObject()
            .Where(property => property.Value.ValueKind == JsonValueKind.Object)
            .Select(property => property.Value);

    private static HashSet<int> IntValues(JsonElement array) =>
        array.EnumerateArray().Select(element => element.GetInt32()).ToHashSet();
}
