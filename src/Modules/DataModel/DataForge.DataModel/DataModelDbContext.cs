using DataForge.DataModel;
using Microsoft.EntityFrameworkCore;

namespace DataForge.DataModel;

/// <summary>
/// DataModel room's own DbContext: collection, field and relation metadata ONLY.
/// Identity lives in the Identity room; file/folder tables live in Storage.
/// Users' dynamic data tables are NOT EF-managed (raw DDL + Dapper).
/// Uses a dedicated migrations history table so coexisting room contexts never collide.
/// </summary>
public class DataModelDbContext : DbContext
{
    public const string HistoryTable = "__DataForge_Migrations_DataModel";

    public DataModelDbContext(DbContextOptions<DataModelDbContext> options) : base(options) { }

    public DbSet<CollectionMeta> CollectionMetas => Set<CollectionMeta>();
    public DbSet<FieldMeta> FieldMetas => Set<FieldMeta>();
    public DbSet<RelationMeta> RelationMetas => Set<RelationMeta>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // CollectionMeta (must match the existing database schema exactly)
        builder.Entity<CollectionMeta>(e =>
        {
            e.ToTable("collection_metas");
            e.HasKey(c => c.Id);
            e.HasIndex(c => c.TableName).IsUnique();
            e.HasIndex(c => c.Name).IsUnique();
            e.Property(c => c.Name).HasMaxLength(50);
            e.Property(c => c.TableName).HasMaxLength(63);
            e.Property(c => c.Singleton).HasDefaultValue(false);
            e.Property(c => c.PrimaryKey).HasMaxLength(50).HasDefaultValue("id");
            e.Property(c => c.PkType).HasMaxLength(20).HasDefaultValue("auto-increment");
            e.Property(c => c.Id).ValueGeneratedOnAdd();
        });

        // FieldMeta (must match the existing database schema exactly)
        builder.Entity<FieldMeta>(e =>
        {
            e.ToTable("field_metas");
            e.HasKey(f => f.Id);
            e.Property(f => f.Id).ValueGeneratedOnAdd();
            e.Property(f => f.CollectionId);
            e.Property(f => f.Name).HasMaxLength(63);
            e.Property(f => f.Label).HasMaxLength(100);
            e.Property(f => f.Type).HasConversion<string>();
            e.Property(f => f.Width).HasMaxLength(10).HasDefaultValue("full");
            e.Property(f => f.Note).HasMaxLength(500);
            e.Property(f => f.Interface).HasMaxLength(50);
            e.Property(f => f.DefaultValue).HasMaxLength(255);
            e.Property(f => f.MaxLength);
            e.Property(f => f.IsUnique).HasDefaultValue(false);
            e.Property(f => f.IsIndexed).HasDefaultValue(false);
            e.HasOne(f => f.Collection)
             .WithMany(c => c.Fields)
             .HasForeignKey(f => f.CollectionId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        // RelationMeta (must match the existing database schema exactly)
        builder.Entity<RelationMeta>(e =>
        {
            e.ToTable("relation_metas");
            e.HasKey(r => r.Id);
            e.Property(r => r.Id).ValueGeneratedOnAdd();
            e.Property(r => r.ManyCollection).HasColumnName("many_collection").HasMaxLength(63).IsRequired();
            e.Property(r => r.ManyField).HasColumnName("many_field").HasMaxLength(63).IsRequired();
            e.Property(r => r.OneCollection).HasColumnName("one_collection").HasMaxLength(63).IsRequired();
            e.Property(r => r.OneField).HasColumnName("one_field").HasMaxLength(63);
            e.Property(r => r.OnDelete).HasColumnName("on_delete").HasMaxLength(20).HasDefaultValue("SET NULL");
            e.Property(r => r.OnDeselect).HasColumnName("on_deselect").HasMaxLength(20);
            e.HasIndex(r => new { r.ManyCollection, r.ManyField }).IsUnique();
        });
    }
}
