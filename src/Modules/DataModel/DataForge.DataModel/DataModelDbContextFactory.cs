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
            .UseNpgsql("Host=localhost;Database=DataForgeDB;Username=postgres;Password=pass1234;",
                x => x.MigrationsHistoryTable(DataModelDbContext.HistoryTable));
        return new DataModelDbContext(optionsBuilder.Options);
    }
}
