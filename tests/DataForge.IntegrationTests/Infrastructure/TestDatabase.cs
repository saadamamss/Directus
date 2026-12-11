using Npgsql;

namespace DataForge.IntegrationTests.Infrastructure;

/// <summary>
/// Owns the throwaway integration database. The suite runs against a real
/// PostgreSQL instance because the product's core behaviour is runtime DDL.
/// </summary>
public static class TestDatabase
{
    public const string Name = "DataForgeDB_Test";

    // Admin connection: used only to drop/create the test database.
    private const string AdminConnectionString =
        "Host=localhost;Database=postgres;Username=postgres;Password=pass1234;";

    public static string ConnectionString =>
        $"Host=localhost;Database={Name};Username=postgres;Password=pass1234;";

    public static async Task RecreateAsync()
    {
        await using var conn = new NpgsqlConnection(AdminConnectionString);
        await conn.OpenAsync();

        await ExecuteAsync(conn, $"DROP DATABASE IF EXISTS \"{Name}\" WITH (FORCE)");
        await ExecuteAsync(conn, $"CREATE DATABASE \"{Name}\"");
    }

    public static async Task DropAsync()
    {
        await using var conn = new NpgsqlConnection(AdminConnectionString);
        await conn.OpenAsync();

        // The app may still hold connections until the host is disposed.
        await ExecuteAsync(conn, $"""
            SELECT pg_terminate_backend(pid)
            FROM pg_stat_activity
            WHERE datname = '{Name}' AND pid <> pg_backend_pid()
            """);
        await ExecuteAsync(conn, $"DROP DATABASE IF EXISTS \"{Name}\" WITH (FORCE)");
    }

    public static async Task<T> ScalarAsync<T>(string sql, params object?[] args)
    {
        await using var conn = new NpgsqlConnection(ConnectionString);
        await conn.OpenAsync();
        await using var cmd = BuildCommand(conn, sql, args);
        var value = await cmd.ExecuteScalarAsync();
        return (T)Convert.ChangeType(value!, typeof(T));
    }

    public static async Task<long> CountAsync(string sql, params object?[] args) =>
        await ScalarAsync<long>(sql, args);

    /// <summary>Runs a statement (e.g. test-only DDL) against the test database.</summary>
    public static async Task ExecuteAsync(string sql, params object?[] args)
    {
        await using var conn = new NpgsqlConnection(ConnectionString);
        await conn.OpenAsync();
        await using var cmd = BuildCommand(conn, sql, args);
        await cmd.ExecuteNonQueryAsync();
    }

    private static async Task ExecuteAsync(NpgsqlConnection conn, string sql)
    {
        await using var cmd = new NpgsqlCommand(sql, conn);
        await cmd.ExecuteNonQueryAsync();
    }

    private static NpgsqlCommand BuildCommand(NpgsqlConnection conn, string sql, object?[] args)
    {
        var cmd = new NpgsqlCommand(sql, conn);
        foreach (var arg in args)
            cmd.Parameters.Add(new NpgsqlParameter { Value = arg ?? DBNull.Value });
        return cmd;
    }
}
