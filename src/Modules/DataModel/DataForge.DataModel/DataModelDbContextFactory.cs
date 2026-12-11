using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace DataForge.DataModel;

/// <summary>
/// Design-time factory so `dotnet ef migrations add` works on this class library
/// without booting the Api host. Tooling-only; reads the standard dev connection string.
/// </summary>
public class DataModelDbContextFactory : IDesignTimeDbContextFactory<DataModelDbContext>
{
    public DataModelDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<DataModelDbContext>();
        optionsBuilder
            .UseNpgsql(ResolveConnectionString(),
                x => x.MigrationsHistoryTable(DataModelDbContext.HistoryTable));
        return new DataModelDbContext(optionsBuilder.Options);
    }

    /// <summary>
    /// Resolves the design-time connection string: the standard
    /// <c>ConnectionStrings__DefaultConnection</c> environment variable wins, otherwise the Api
    /// host's appsettings pair (Development overriding base) is read from the nearest repository
    /// root above the current directory. Deliberately duplicated verbatim in the Identity and
    /// Storage factories — the architecture walls forbid the rooms sharing a helper project.
    /// </summary>
    private static string ResolveConnectionString()
    {
        var fromEnvironment = Environment.GetEnvironmentVariable("ConnectionStrings__DefaultConnection");
        if (!IsUnset(fromEnvironment))
            return fromEnvironment!;

        var hostConfigDirectory = FindHostConfigDirectory();
        if (hostConfigDirectory is not null)
        {
            var value = ReadConnectionString(Path.Combine(hostConfigDirectory, "appsettings.json"));

            var developmentPath = Path.Combine(hostConfigDirectory, "appsettings.Development.json");
            var development = ReadConnectionString(developmentPath);
            if (!IsUnset(development))
                value = development;

            if (!IsUnset(value))
                return value!;
        }

        throw new InvalidOperationException(
            "No design-time connection string found. " +
            "Set ConnectionStrings__DefaultConnection or run dotnet ef from inside the repository.");
    }

    private static string? FindHostConfigDirectory()
    {
        for (var directory = new DirectoryInfo(Directory.GetCurrentDirectory());
             directory is not null;
             directory = directory.Parent)
        {
            var candidate = Path.Combine(directory.FullName, "src", "Hosts", "DataForge.Api");
            if (File.Exists(Path.Combine(candidate, "appsettings.json")))
                return candidate;
        }

        return null;
    }

    private static string? ReadConnectionString(string path)
    {
        if (!File.Exists(path))
            return null;

        using var document = JsonDocument.Parse(
            File.ReadAllText(path),
            new JsonDocumentOptions { CommentHandling = JsonCommentHandling.Skip, AllowTrailingCommas = true });

        return document.RootElement.TryGetProperty("ConnectionStrings", out var connectionStrings)
               && connectionStrings.ValueKind == JsonValueKind.Object
               && connectionStrings.TryGetProperty("DefaultConnection", out var value)
               && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
    }

    private static bool IsUnset(string? value) =>
        string.IsNullOrWhiteSpace(value) || value.TrimStart().StartsWith('<');
}
