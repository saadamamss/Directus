using System.Net;
using System.Text.Json;
using DataForge.IntegrationTests.Infrastructure;

namespace DataForge.IntegrationTests;

[Collection(ApiCollection.Name)]
public sealed class ApiSmokeTests
{
    private readonly ApiFixture _api;

    public ApiSmokeTests(ApiFixture api) => _api = api;

    [Fact]
    public async Task Health_endpoint_is_public_and_healthy()
    {
        using var client = _api.CreateAnonymousClient();

        var response = await client.GetAsync("/api/v1/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.ReadAsync();
        Assert.Equal("healthy", body.GetProperty("status").GetString());
        Assert.Equal("connected", body.GetProperty("database").GetString());
    }

    [Fact]
    public async Task Collections_require_authentication()
    {
        using var client = _api.CreateAnonymousClient();

        var response = await client.GetAsync("/api/v1/collections");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Items_require_authentication()
    {
        using var client = _api.CreateAnonymousClient();

        var response = await client.GetAsync("/api/v1/items/any_collection");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Authenticated_client_can_list_collections()
    {
        var response = await _api.Client.GetAsync("/api/v1/collections");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var data = await response.DataAsync();
        Assert.Equal(JsonValueKind.Array, data.ValueKind);
    }

    [Fact]
    public async Task Unknown_collection_returns_404()
    {
        var response = await _api.Client.GetAsync("/api/v1/items/does_not_exist");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
