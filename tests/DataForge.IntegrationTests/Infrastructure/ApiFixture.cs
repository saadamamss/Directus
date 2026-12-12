using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace DataForge.IntegrationTests.Infrastructure;

/// <summary>
/// Boots the real API host against a fresh test database, then authenticates
/// once. Authentication is manual because the login endpoint issues
/// <c>Secure</c> HttpOnly cookies and the test server speaks plain HTTP.
/// </summary>
public sealed class ApiFixture : IAsyncLifetime
{
    public const string AdminEmail = "admin@starter.com";
    public const string AdminPassword = "Admin@123456";

    // The host refuses to sign JWTs with the tracked placeholder (128 bits), and CI has no
    // user-secrets, so the suite supplies its own clearly fake signing material.
    private const string TestJwtSecret = "integration-tests-only-signing-secret-32-bytes-minimum";
    private const string TestApiKey = "integration-tests-only-api-key";

    private WebApplicationFactory<Program>? _factory;
    private string? _previousJwtSecret;
    private string? _previousApiKey;

    public HttpClient Client { get; private set; } = null!;
    public string AccessToken { get; private set; } = string.Empty;

    public async Task InitializeAsync()
    {
        await TestDatabase.RecreateAsync();

        // The API reads the connection string and the JWT settings while building its host
        // (Program.cs reads JwtSettings eagerly for token validation, AuthService binds it
        // lazily), so the overrides have to exist before CreateClient() starts the host.
        _previousJwtSecret = Environment.GetEnvironmentVariable("JwtSettings__Secret");
        _previousApiKey = Environment.GetEnvironmentVariable("ApiKey");

        Environment.SetEnvironmentVariable(
            "ConnectionStrings__DefaultConnection", TestDatabase.ConnectionString);
        Environment.SetEnvironmentVariable("JwtSettings__Secret", TestJwtSecret);
        Environment.SetEnvironmentVariable("ApiKey", TestApiKey);

        var contentRoot = FindApiProjectDirectory();

        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseContentRoot(contentRoot);
            builder.UseSetting("ConnectionStrings:DefaultConnection", TestDatabase.ConnectionString);
            builder.ConfigureAppConfiguration((_, config) =>
                config.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["ConnectionStrings:DefaultConnection"] = TestDatabase.ConnectionString,
                    ["JwtSettings:Secret"] = TestJwtSecret,
                    ["ApiKey"] = TestApiKey
                }));
        });

        Client = _factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = false
        });

        var login = await Client.PostAsJsonAsync("/api/v1/auth/login", new
        {
            email = AdminEmail,
            password = AdminPassword
        });

        if (!login.IsSuccessStatusCode)
        {
            var body = await login.Content.ReadAsStringAsync();
            throw new InvalidOperationException(
                $"Login failed with {(int)login.StatusCode}: {body}");
        }

        AccessToken = login.Headers.TryGetValues("Set-Cookie", out var cookies)
            ? cookies
                .Select(cookie => cookie.Split(';', 2)[0])
                .FirstOrDefault(cookie => cookie.StartsWith("accessToken=", StringComparison.Ordinal))
                ?.Split('=', 2)[1] ?? string.Empty
            : string.Empty;

        if (string.IsNullOrWhiteSpace(AccessToken))
            throw new InvalidOperationException("Login did not return an accessToken cookie.");

        Client.DefaultRequestHeaders.TryAddWithoutValidation(
            "Cookie", $"accessToken={AccessToken}");
    }

    public HttpClient CreateAnonymousClient() =>
        _factory!.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
            HandleCookies = false
        });

    public async Task DisposeAsync()
    {
        Client?.Dispose();
        if (_factory is not null)
            await _factory.DisposeAsync();

        Environment.SetEnvironmentVariable("ConnectionStrings__DefaultConnection", null);
        Environment.SetEnvironmentVariable("JwtSettings__Secret", _previousJwtSecret);
        Environment.SetEnvironmentVariable("ApiKey", _previousApiKey);
        await TestDatabase.DropAsync();
    }

    /// <summary>
    /// <c>WebApplicationFactory</c> cannot infer the content root from the
    /// <c>.slnx</c> solution, so walk up to the backend root explicitly.
    /// </summary>
    private static string FindApiProjectDirectory()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null)
        {
            if (File.Exists(Path.Combine(dir.FullName, "DataForge.slnx")))
            {
                var api = Path.Combine(dir.FullName, "src", "Hosts", "DataForge.Api");
                if (Directory.Exists(api))
                    return api;
            }

            dir = dir.Parent;
        }

        throw new DirectoryNotFoundException(
            "Could not locate src/Hosts/DataForge.Api from the test output directory.");
    }
}

[CollectionDefinition(Name)]
public sealed class ApiCollection : ICollectionFixture<ApiFixture>
{
    public const string Name = "api";
}
