using DataForge.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace DataForge.Identity;

/// <summary>
/// Identity room's own DbContext: ONLY identity tables (users, roles, claims, logins, tokens).
/// Meta tables live in the DataModel room; file/folder tables live in Storage.
/// Uses a dedicated migrations history table so coexisting room contexts never collide.
/// </summary>
public class IdentityDbContext : IdentityDbContext<User, IdentityRole, string>
{
    public const string HistoryTable = "__DataForge_Migrations_Identity";

    public IdentityDbContext(DbContextOptions<IdentityDbContext> options) : base(options) { }

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // Custom table names (must match the existing database schema exactly)
        builder.Entity<User>().ToTable("users");
        builder.Entity<IdentityRole>().ToTable("roles");
        builder.Entity<IdentityUserRole<string>>().ToTable("user_roles");
        builder.Entity<IdentityUserClaim<string>>().ToTable("user_claims");
        builder.Entity<IdentityUserLogin<string>>().ToTable("user_logins");
        builder.Entity<IdentityRoleClaim<string>>().ToTable("role_claims");
        builder.Entity<IdentityUserToken<string>>().ToTable("user_tokens");
    }
}
