using DataForge.Storage;
using Microsoft.EntityFrameworkCore;

namespace DataForge.Storage;

/// <summary>
/// Storage room's own DbContext: file and folder metadata only.
/// Identity lives in the Identity room; meta tables live in the DataModel room.
/// Uses a dedicated migrations history table so coexisting room contexts never collide.
/// </summary>
public class StorageDbContext : DbContext
{
    public const string HistoryTable = "__DataForge_Migrations_Storage";

    public StorageDbContext(DbContextOptions<StorageDbContext> options) : base(options) { }

    public DbSet<FileMeta> FileMetas => Set<FileMeta>();
    public DbSet<FolderMeta> FolderMetas => Set<FolderMeta>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        // FileMeta (must match the existing database schema exactly)
        builder.Entity<FileMeta>(e =>
        {
            e.ToTable("file_metas");
            e.HasKey(f => f.Id);
            e.Property(f => f.Id).HasColumnName("id").HasDefaultValueSql("gen_random_uuid()");
            e.Property(f => f.FilenameDisk).HasColumnName("filename_disk").HasMaxLength(255).IsRequired();
            e.Property(f => f.FilenameDownload).HasColumnName("filename_download").HasMaxLength(255).IsRequired();
            e.Property(f => f.Title).HasColumnName("title").HasMaxLength(255);
            e.Property(f => f.Type).HasColumnName("type").HasMaxLength(100).IsRequired();
            e.Property(f => f.Filesize).HasColumnName("filesize");
            e.Property(f => f.Width).HasColumnName("width");
            e.Property(f => f.Height).HasColumnName("height");
            e.Property(f => f.UploadedBy).HasColumnName("uploaded_by");
            e.Property(f => f.UploadedOn).HasColumnName("uploaded_on").HasDefaultValueSql("NOW()");
            e.Property(f => f.FolderId).HasColumnName("folder_id");
            e.HasOne(f => f.Folder)
             .WithMany(fo => fo.Files)
             .HasForeignKey(f => f.FolderId)
             .OnDelete(DeleteBehavior.SetNull);
        });

        // FolderMeta (must match the existing database schema exactly)
        builder.Entity<FolderMeta>(e =>
        {
            e.ToTable("folders");
            e.HasKey(f => f.Id);
            e.Property(f => f.Id).HasColumnName("id").ValueGeneratedOnAdd();
            e.Property(f => f.Name).HasColumnName("name").HasMaxLength(255).IsRequired();
            e.Property(f => f.ParentId).HasColumnName("parent_id");
            e.Property(f => f.SortOrder).HasColumnName("sort_order").HasDefaultValue(0);
            e.Property(f => f.CreatedAt).HasColumnName("created_at").HasDefaultValueSql("NOW()");
            e.HasOne(f => f.Parent)
             .WithMany(f => f.Children)
             .HasForeignKey(f => f.ParentId)
             .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
