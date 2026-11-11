using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace DataForge.Identity;

/// <summary>
/// Design-time factory so `dotnet ef migrations add` works on this class library
/// without booting the Api host. Tooling-only; reads the standard dev connection string.
/// </summary>
public class IdentityDbContextFactory : IDesignTimeDbContextFactory<IdentityDbContext>
{
    public IdentityDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<IdentityDbContext>();
        optionsBuilder
            .UseNpgsql("Host=localhost;Database=DataForgeDB;Username=postgres;Password=pass1234;",
                x => x.MigrationsHistoryTable(IdentityDbContext.HistoryTable));
        return new IdentityDbContext(optionsBuilder.Options);
    }
}
