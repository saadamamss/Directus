using System.Net.Http.Json;
using System.Text.Json;

namespace DataForge.IntegrationTests.Infrastructure;

public static class ApiTestExtensions
{
    /// <summary>A short, unique, valid identifier (collection/field names).</summary>
    public static string Unique(string prefix) =>
        $"{prefix}_{Guid.NewGuid():N}"[..(prefix.Length + 9)];

    public static async Task<JsonElement> ReadAsync(this HttpResponseMessage response)
    {
        var text = await response.Content.ReadAsStringAsync();
        using var doc = JsonDocument.Parse(text);
        return doc.RootElement.Clone();
    }

    public static async Task<JsonElement> DataAsync(this HttpResponseMessage response)
    {
        var root = await response.ReadAsync();
        return root.GetProperty("data");
    }

    public static async Task EnsureSuccessAsync(this HttpResponseMessage response, string action)
    {
        if (response.IsSuccessStatusCode) return;

        var body = await response.Content.ReadAsStringAsync();
        throw new HttpRequestException(
            $"{action} failed with {(int)response.StatusCode}: {body}");
    }

    // ── Collections ────────────────────────────────────────────
    public static async Task<HttpResponseMessage> CreateCollectionAsync(
        this ApiFixture fixture, string name) =>
        await fixture.Client.PostAsJsonAsync("/api/v1/collections", new { collection = name });

    public static async Task<int> CreateCollectionIdAsync(this ApiFixture fixture, string name)
    {
        var response = await fixture.CreateCollectionAsync(name);
        await response.EnsureSuccessAsync($"create collection \"{name}\"");
        var data = await response.DataAsync();
        return data.GetProperty("meta").GetProperty("id").GetInt32();
    }

    // ── Fields ─────────────────────────────────────────────────
    public static Task<HttpResponseMessage> CreateFieldAsync(
        this ApiFixture fixture, int collectionId, object payload) =>
        fixture.Client.PostAsJsonAsync($"/api/v1/collections/{collectionId}/fields", payload);

    public static async Task CreateFieldAsync(
        this ApiFixture fixture, int collectionId, object payload, string fieldName)
    {
        var response = await fixture.CreateFieldAsync(collectionId, payload);
        await response.EnsureSuccessAsync($"create field \"{fieldName}\"");
    }

    // ── Items ──────────────────────────────────────────────────
    public static Task<HttpResponseMessage> CreateItemAsync(
        this ApiFixture fixture, string collection, object payload) =>
        fixture.Client.PostAsJsonAsync($"/api/v1/items/{collection}", payload);

    public static async Task<int> CreateItemIdAsync(
        this ApiFixture fixture, string collection, object payload)
    {
        var response = await fixture.CreateItemAsync(collection, payload);
        await response.EnsureSuccessAsync($"create item in \"{collection}\"");
        var data = await response.DataAsync();
        return data.GetProperty("id").GetInt32();
    }
}
