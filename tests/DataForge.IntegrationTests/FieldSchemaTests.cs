using System.Net;
using System.Net.Http.Json;
using DataForge.IntegrationTests.Infrastructure;

namespace DataForge.IntegrationTests;

/// <summary>
/// Field-schema update paths: the real column is the source of truth, so changing
/// <c>schema.defaultValue</c> or <c>schema.dataType</c> must reach PostgreSQL, and
/// user-supplied raw types must survive a strict validation gate before DDL.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class FieldSchemaTests
{
    private readonly ApiFixture _api;

    public FieldSchemaTests(ApiFixture api) => _api = api;

    [Fact]
    public async Task Clearing_a_default_drops_it_from_the_real_column()
    {
        var collection = ApiTestExtensions.Unique("it_schema");
        var collectionId = await _api.CreateCollectionIdAsync(collection);

        var create = await _api.CreateFieldAsync(collectionId, new
        {
            field = "started_on",
            type = "DATE",
            schema = new { defaultValue = "CURRENT_DATE" }
        });
        await create.EnsureSuccessAsync("create field with default");
        var fieldId = (await create.DataAsync())
            .GetProperty("meta").GetProperty("id").GetInt32();

        Assert.Equal(1, await HasColumnDefaultAsync(collection, "started_on"));

        // Empty string means "clear the default" (null = leave untouched).
        var patch = await _api.Client.PatchAsJsonAsync(
            $"/api/v1/collections/{collectionId}/fields/{fieldId}",
            new { schema = new { defaultValue = "" } });
        await patch.EnsureSuccessAsync("clear field default");

        Assert.Equal(0, await HasColumnDefaultAsync(collection, "started_on"));

        // A SQL-expression default created via POST can be re-applied via PATCH.
        var reset = await _api.Client.PatchAsJsonAsync(
            $"/api/v1/collections/{collectionId}/fields/{fieldId}",
            new { schema = new { defaultValue = "CURRENT_DATE" } });
        await reset.EnsureSuccessAsync("re-apply expression default");

        Assert.Equal(1, await HasColumnDefaultAsync(collection, "started_on"));
    }

    [Fact]
    public async Task Raw_schema_types_are_validated_before_reaching_ddl()
    {
        var collection = ApiTestExtensions.Unique("it_type");
        var collectionId = await _api.CreateCollectionIdAsync(collection);

        var create = await _api.CreateFieldAsync(collectionId, new
        {
            field = "code",
            type = "STRING"
        });
        await create.EnsureSuccessAsync("create field");
        var fieldId = (await create.DataAsync())
            .GetProperty("meta").GetProperty("id").GetInt32();

        var updateUrl = $"/api/v1/collections/{collectionId}/fields/{fieldId}";
        var initialMaxLength = await ColumnMaxLengthAsync(collection, "code");

        // A parameterised whitelist match must not let trailing SQL through.
        var injection = await _api.Client.PatchAsJsonAsync(updateUrl,
            new { schema = new { dataType = "varchar(10); DROP TABLE x" } });
        Assert.Equal(HttpStatusCode.BadRequest, injection.StatusCode);

        var unknown = await _api.Client.PatchAsJsonAsync(updateUrl,
            new { schema = new { dataType = "definitely_not_a_type" } });
        Assert.Equal(HttpStatusCode.BadRequest, unknown.StatusCode);

        // Rejected payloads must not have altered the table.
        Assert.Equal(1, await TableExistsAsync(collection));
        Assert.Equal(initialMaxLength, await ColumnMaxLengthAsync(collection, "code"));

        // A well-formed parameterised type is accepted and applied.
        var ok = await _api.Client.PatchAsJsonAsync(updateUrl,
            new { schema = new { dataType = "VARCHAR(42)" } });
        await ok.EnsureSuccessAsync("apply varchar(42)");

        Assert.Equal(42, await ColumnMaxLengthAsync(collection, "code"));

        // Plain defaults are sent as escaped string literals.
        var literal = await _api.Client.PatchAsJsonAsync(updateUrl,
            new { schema = new { defaultValue = "it's here" } });
        await literal.EnsureSuccessAsync("set quoted literal default");

        Assert.Equal(1, await HasColumnDefaultAsync(collection, "code"));
    }

    private static Task<long> HasColumnDefaultAsync(string table, string column) =>
        TestDatabase.CountAsync("""
            SELECT count(*)
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = $1
              AND column_name = $2
              AND column_default IS NOT NULL
            """, table, column);

    private static Task<int> ColumnMaxLengthAsync(string table, string column) =>
        TestDatabase.ScalarAsync<int>("""
            SELECT character_maximum_length
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = $1
              AND column_name = $2
            """, table, column);

    private static Task<long> TableExistsAsync(string table) =>
        TestDatabase.CountAsync(
            "SELECT count(*) FROM pg_tables WHERE schemaname = 'public' AND tablename = $1",
            table);
}
