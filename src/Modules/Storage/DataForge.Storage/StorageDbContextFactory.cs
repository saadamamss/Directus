using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace DataForge.Storage;

/// <summary>
/// Design-time factory so `dotnet ef migrations add` works on this class library
/// without booting the Api host. Tooling-only; reads the standard dev connection string.
/// </summary>
public class StorageDbContextFactory : IDesignTimeDbContextFactory<StorageDbContext>
{
    public StorageDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<StorageDbContext>();
        optionsBuilder
            .UseNpgsql("Host=localhost;Database=DataForgeDB;Username=postgres;Password=pass1234;",
                x => x.MigrationsHistoryTable(StorageDbContext.HistoryTable));
        return new StorageDbContext(optionsBuilder.Options);
    }
}
