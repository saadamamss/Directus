using System.Data.Common;
using Microsoft.EntityFrameworkCore;

namespace DataForge.SharedKernel;

/// <summary>
/// One-time migration baseline for room contexts, used when the database already
/// contains the room's tables from the legacy combined context (see
/// tasks/modular-monolith-migration.md, risk #1). If the room's dedicated history
/// table does not exist yet but the room's schema does, the initial migration is
/// recorded as applied instead of being executed. Fresh databases migrate normally.
/// Provider-agnostic (works over ADO.NET), so SharedKernel needs no Npgsql package.
/// </summary>
public static class MigrationBaseline
{
    /// <param name="dbContext">The room's DbContext.</param>
    /// <param name="historyTable">The room's dedicated migrations history table.</param>
    /// <param name="migrationIds">All migration IDs belonging to this room's context, in order.</param>
    /// <param name="probeTable">An existing table that proves the room's schema is present.</param>
    public static async Task EnsureAsync<TContext>(
        TContext dbContext,
        string historyTable,
        IReadOnlyList<string> migrationIds,
        string probeTable,
        CancellationToken ct = default) where TContext : DbContext
    {
        await dbContext.Database.OpenConnectionAsync(ct);
        var conn = dbContext.Database.GetDbConnection();

        var existsTable = await ScalarAsync(conn,
            "SELECT COUNT(*) FROM information_schema.tables WHERE table_name = @p", probeTable, ct);

        if (existsTable == 0)
        {
            await dbContext.Database.CloseConnectionAsync();
            await dbContext.Database.MigrateAsync(ct);
            return;
        }

        var existsHistory = await ScalarAsync(conn,
            "SELECT COUNT(*) FROM information_schema.tables WHERE table_name = @p", historyTable, ct);

        if (existsHistory == 0)
        {
            var quoted = $"\"{historyTable}\"";
            await ExecAsync(conn,
                $"CREATE TABLE {quoted} (\"MigrationId\" character varying(150) NOT NULL, \"ProductVersion\" character varying(32) NOT NULL, CONSTRAINT \"PK_{historyTable}\" PRIMARY KEY (\"MigrationId\"))", ct);

            var version = typeof(DbContext).Assembly.GetName().Version?.ToString() ?? "0.0.0";
            foreach (var id in migrationIds)
            {
                await ExecAsync(conn,
                    $"INSERT INTO {quoted} (\"MigrationId\", \"ProductVersion\") VALUES (@p1, @p2)", ct, id, version);
            }
        }

        // History table exists → migrations were applied before; MigrateAsync no-ops.
        await dbContext.Database.CloseConnectionAsync();
        await dbContext.Database.MigrateAsync(ct);
    }

    private static async Task<long> ScalarAsync(DbConnection conn, string sql, string param, CancellationToken ct)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        var p = cmd.CreateParameter();
        p.ParameterName = "@p";
        p.Value = param;
        cmd.Parameters.Add(p);
        var result = await cmd.ExecuteScalarAsync(ct);
        return Convert.ToInt64(result);
    }

    private static async Task ExecAsync(DbConnection conn, string sql, CancellationToken ct, params object[] values)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        for (var i = 0; i < values.Length; i++)
        {
            var p = cmd.CreateParameter();
            p.ParameterName = $"@p{i + 1}";
            p.Value = values[i];
            cmd.Parameters.Add(p);
        }
        await cmd.ExecuteNonQueryAsync(ct);
    }
}
