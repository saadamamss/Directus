using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using DataForge.IntegrationTests.Infrastructure;

namespace DataForge.IntegrationTests;

[Collection(ApiCollection.Name)]
public sealed class ItemsAndFiltersTests
{
    private readonly ApiFixture _api;

    public ItemsAndFiltersTests(ApiFixture api) => _api = api;

    [Fact]
    public async Task Items_crud_and_pagination_work_end_to_end()
    {
        var name = ApiTestExtensions.Unique("it_items");
        var id = await _api.CreateCollectionIdAsync(name);

        await _api.CreateFieldAsync(id, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(id, new { field = "status", type = "STRING" }, "status");
        await _api.CreateFieldAsync(id, new { field = "rating", type = "BIGINT" }, "rating");
        await _api.CreateFieldAsync(id, new { field = "note", type = "STRING" }, "note");

        var first = await _api.CreateItemIdAsync(name, new
        {
            title = "Alpha",
            status = "published",
            rating = 5,
            note = "first"
        });
        await _api.CreateItemIdAsync(name, new { title = "Beta", status = "draft", rating = 3 });

        // Read one
        var one = await _api.Client.GetAsync($"/api/v1/items/{name}/{first}");
        Assert.Equal(HttpStatusCode.OK, one.StatusCode);
        var oneData = await one.DataAsync();
        Assert.Equal("Alpha", oneData.GetProperty("title").GetString());

        // Update
        var patch = await _api.Client.PatchAsJsonAsync(
            $"/api/v1/items/{name}/{first}", new { title = "Alpha Updated" });
        Assert.Equal(HttpStatusCode.OK, patch.StatusCode);

        var afterPatch = await _api.Client.GetAsync($"/api/v1/items/{name}/{first}");
        Assert.Equal("Alpha Updated", (await afterPatch.DataAsync()).GetProperty("title").GetString());

        // Pagination
        var page = await _api.Client.GetAsync($"/api/v1/items/{name}?page=1&limit=1");
        Assert.Equal(HttpStatusCode.OK, page.StatusCode);
        var pageData = await page.DataAsync();
        Assert.Equal(2, pageData.GetProperty("total").GetInt32());
        Assert.Equal(2, pageData.GetProperty("totalPages").GetInt32());
        Assert.Equal(1, pageData.GetProperty("items").GetArrayLength());

        // Bulk delete
        var delete = await _api.Client.SendAsync(new HttpRequestMessage(HttpMethod.Delete,
            $"/api/v1/items/{name}")
        {
            Content = JsonContent.Create(new { ids = new[] { first.ToString() } })
        });
        Assert.Equal(HttpStatusCode.OK, delete.StatusCode);

        var remaining = await _api.Client.GetAsync($"/api/v1/items/{name}");
        Assert.Equal(1, (await remaining.DataAsync()).GetProperty("total").GetInt32());
    }

    [Fact]
    public async Task Filters_cover_scalar_array_null_relational_and_logical_operators()
    {
        var name = ApiTestExtensions.Unique("it_filter");
        var id = await _api.CreateCollectionIdAsync(name);

        await _api.CreateFieldAsync(id, new { field = "title", type = "STRING" }, "title");
        await _api.CreateFieldAsync(id, new { field = "status", type = "STRING" }, "status");
        await _api.CreateFieldAsync(id, new { field = "rating", type = "BIGINT" }, "rating");
        await _api.CreateFieldAsync(id, new { field = "note", type = "STRING" }, "note");

        await _api.CreateItemIdAsync(name, new { title = "Alpha", status = "published", rating = 5, note = "first" });
        await _api.CreateItemIdAsync(name, new { title = "Beta", status = "published", rating = 3, note = (string?)null });
        await _api.CreateItemIdAsync(name, new { title = "Gamma", status = "draft", rating = 1, note = "third" });
        await _api.CreateItemIdAsync(name, new { title = "Delta", status = "draft", rating = 9, note = (string?)null });
        await _api.CreateItemIdAsync(name, new { title = "Alphabet", status = "archived", rating = 7, note = "" });

        Assert.Equal(2, await TotalAsync(name, "filter[status][_eq]=published"));
        Assert.Equal(4, await TotalAsync(name,
            "filter[status][_in][]=published&filter[status][_in][]=draft"));
        Assert.Equal(2, await TotalAsync(name, "filter[title][_contains]=Alpha"));
        Assert.Equal(2, await TotalAsync(name, "filter[note][_null]=1"));
        Assert.Equal(3, await TotalAsync(name, "filter[note][_nnull]=1"));
        Assert.Equal(1, await TotalAsync(name, "filter[note][_empty]=1"));
        Assert.Equal(2, await TotalAsync(name, "filter[rating][_gte]=7"));
        Assert.Equal(2, await TotalAsync(name,
            "filter[rating][_between][]=2&filter[rating][_between][]=5"));
        Assert.Equal(2, await TotalAsync(name,
            "filter[_or][0][status][_eq]=archived&filter[_or][1][rating][_lt]=2"));
        Assert.Equal(2, await TotalAsync(name, "search=Alpha"));

        // Invalid operator is rejected with a validation error, not a 500.
        var invalid = await _api.Client.GetAsync(
            $"/api/v1/items/{name}?filter[title][_bogus]=x");
        Assert.Equal(HttpStatusCode.BadRequest, invalid.StatusCode);
    }

    private async Task<int> TotalAsync(string collection, string query)
    {
        var response = await _api.Client.GetAsync($"/api/v1/items/{collection}?{query}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var data = await response.DataAsync();
        return data.GetProperty("total").GetInt32();
    }
}
