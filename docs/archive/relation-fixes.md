# DataForge — Relation Schema Final Fix (Directus-Compatible)

> ✅ **COMPLETED 2026-12-10** (verified)
>
> **Status:** DONE · **Area:** backend · **Created:** 2026-05

## الهدف
نخلي الـ response بتاع relations يبقى زي Directus بالظبط للحاجات اللي عندنا.

---

## الإصلاح الأول — `RelationSchemaDto.cs`

استبدل المحتوى كله:

```csharp
// File: Relations/DTOs/RelationSchemaDto.cs
namespace DataForge.Relations.DTOs;

public class RelationSchemaDto
{
    // FK constraint info — جايين من information_schema (null لو مش FK)
    public string? ConstraintName    { get; set; }
    public string? Table             { get; set; }
    public string? Column            { get; set; }
    public string? ForeignKeySchema  { get; set; }
    public string? ForeignKeyTable   { get; set; }
    public string? ForeignKeyColumn  { get; set; }
    public string? OnUpdate          { get; set; }
    public string? OnDelete          { get; set; }

    // M2M only
    public string? JunctionCollection   { get; set; }
    public string? JunctionField        { get; set; }
    public string? RelatedJunctionField { get; set; }
}
```

---

## الإصلاح الثاني — `RelationMetaResponseDto.cs`

استبدل المحتوى كله:

```csharp
// File: Relations/DTOs/RelationMetaResponseDto.cs
namespace DataForge.Relations.DTOs;

public class RelationMetaResponseDto
{
    public int     Id                    { get; set; }
    public string  ManyCollection        { get; set; } = string.Empty;
    public string  ManyField             { get; set; } = string.Empty;
    public string  OneCollection         { get; set; } = string.Empty;
    public string? OneField              { get; set; }
    public string? OneDeselectAction     { get; set; }   // ← جديد (كان بيتضيع)
    public string? JunctionField         { get; set; }   // ← جديد (M2M only)
}
```

---

## الإصلاح الثالث — `RelationMeta.cs`

أضف `OnDeselect` و`OnDelete`:

```csharp
// File: Relations/RelationMeta.cs
namespace DataForge.Relations;

public class RelationMeta
{
    public int     Id             { get; set; }
    public string  ManyCollection { get; set; } = string.Empty;
    public string  ManyField      { get; set; } = string.Empty;
    public string  OneCollection  { get; set; } = string.Empty;
    public string? OneField       { get; set; }
    public string  OnDelete       { get; set; } = "SET NULL";   // ← جديد
    public string? OnDeselect     { get; set; }                 // ← جديد
}
```

---

## الإصلاح الرابع — Migration

```bash
dotnet ef migrations add AddRelationBehaviorFields
dotnet ef database update
```

أو SQL مباشرة:

```sql
ALTER TABLE relation_metas ADD COLUMN IF NOT EXISTS on_delete  VARCHAR(20) NOT NULL DEFAULT 'SET NULL';
ALTER TABLE relation_metas ADD COLUMN IF NOT EXISTS on_deselect VARCHAR(20);
```

---

## الإصلاح الخامس — `AppDbContext.cs`

في `OnModelCreating`، عدّل الـ `RelationMeta` configuration:

```csharp
builder.Entity<RelationMeta>(e =>
{
    e.ToTable("relation_metas");
    e.HasKey(r => r.Id);
    e.Property(r => r.Id).ValueGeneratedOnAdd();
    e.Property(r => r.ManyCollection).HasColumnName("many_collection").HasMaxLength(63).IsRequired();
    e.Property(r => r.ManyField).HasColumnName("many_field").HasMaxLength(63).IsRequired();
    e.Property(r => r.OneCollection).HasColumnName("one_collection").HasMaxLength(63).IsRequired();
    e.Property(r => r.OneField).HasColumnName("one_field").HasMaxLength(63);
    e.Property(r => r.OnDelete).HasColumnName("on_delete").HasMaxLength(20).HasDefaultValue("SET NULL");     // ← جديد
    e.Property(r => r.OnDeselect).HasColumnName("on_deselect").HasMaxLength(20);                             // ← جديد
    e.HasIndex(r => new { r.ManyCollection, r.ManyField }).IsUnique();
});
```

---

## الإصلاح السادس — `DdlService.cs`

### 6a — عدّل `AddForeignKeyColumnAsync`

```csharp
public async Task AddForeignKeyColumnAsync(
    string tableName,
    string columnName,
    string targetTable,
    string targetColumn  = "id",
    bool   required      = false,
    string targetPkType  = "auto-increment",
    string onDelete      = "SET NULL")          // ← parameter جديد
{
    var safeTable     = _sanitizer.Sanitize(tableName,    "table name");
    var safeColumn    = _sanitizer.Sanitize(columnName,   "column name");
    var safeTarget    = _sanitizer.Sanitize(targetTable,  "table name");
    var safeTargetCol = _sanitizer.Sanitize(targetColumn, "column name");

    var colType = PkTypeToDbType(targetPkType);
    var sql = $"ALTER TABLE \"{safeTable}\" ADD COLUMN IF NOT EXISTS \"{safeColumn}\" {colType}";

    var onDeleteClause = onDelete.ToUpperInvariant() switch
    {
        "CASCADE"   => "ON DELETE CASCADE",
        "RESTRICT"  => "ON DELETE RESTRICT",
        "NO ACTION" => "ON DELETE NO ACTION",
        _           => "ON DELETE SET NULL"
    };

    sql += $" REFERENCES \"{safeTarget}\" (\"{safeTargetCol}\") {onDeleteClause}";

    await _db.Database.ExecuteSqlRawAsync(sql);
}
```

### 6b — أضف `GetForeignKeyInfoAsync`

أضف الكود ده في آخر `DdlService.cs` قبل الـ closing brace:

```csharp
public record ForeignKeyInfo(
    string  ConstraintName,
    string  Table,
    string  Column,
    string  ForeignKeySchema,
    string  ForeignKeyTable,
    string  ForeignKeyColumn,
    string  OnUpdate,
    string  OnDelete
);

public async Task<ForeignKeyInfo?> GetForeignKeyInfoAsync(string tableName, string columnName)
{
    var safe    = _sanitizer.Sanitize(tableName,  "table name");
    var safeCol = _sanitizer.Sanitize(columnName, "column name");

    var sql = @"
        SELECT
            tc.constraint_name                AS constraint_name,
            kcu.table_name                    AS table_name,
            kcu.column_name                   AS column_name,
            ccu.table_schema                  AS fk_schema,
            ccu.table_name                    AS fk_table,
            ccu.column_name                   AS fk_column,
            rc.update_rule                    AS on_update,
            rc.delete_rule                    AS on_delete
        FROM information_schema.table_constraints       tc
        JOIN information_schema.key_column_usage        kcu
            ON  tc.constraint_name = kcu.constraint_name
            AND tc.table_schema    = kcu.table_schema
        JOIN information_schema.referential_constraints rc
            ON  tc.constraint_name = rc.constraint_name
            AND tc.table_schema    = rc.constraint_schema
        JOIN information_schema.key_column_usage        ccu
            ON  rc.unique_constraint_name   = ccu.constraint_name
            AND rc.unique_constraint_schema = ccu.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY'
          AND tc.table_schema    = 'public'
          AND kcu.table_name     = {0}
          AND kcu.column_name    = {1}";

    var row = await _db.Database
        .SqlQueryRaw<ForeignKeyInfoRaw>(sql, safe, safeCol)
        .FirstOrDefaultAsync();

    if (row is null) return null;

    return new ForeignKeyInfo(
        ConstraintName:   row.constraint_name,
        Table:            row.table_name,
        Column:           row.column_name,
        ForeignKeySchema: row.fk_schema,
        ForeignKeyTable:  row.fk_table,
        ForeignKeyColumn: row.fk_column,
        OnUpdate:         row.on_update,
        OnDelete:         row.on_delete
    );
}

public class ForeignKeyInfoRaw
{
    public string constraint_name { get; set; } = "";
    public string table_name      { get; set; } = "";
    public string column_name     { get; set; } = "";
    public string fk_schema       { get; set; } = "";
    public string fk_table        { get; set; } = "";
    public string fk_column       { get; set; } = "";
    public string on_update       { get; set; } = "NO ACTION";
    public string on_delete       { get; set; } = "NO ACTION";
}
```

---

## الإصلاح السابع — `RelationsService.cs`

استبدل **الكلاسين بالكامل** `GetAllAsync` و `GetByCollectionAsync`:

```csharp
// File: Relations/RelationsService.cs
using System.Text.Json;
using DataForge.Common.DDL;
using DataForge.Data;
using DataForge.Relations.DTOs;
using Microsoft.EntityFrameworkCore;

namespace DataForge.Relations;

public class RelationsService
{
    private readonly AppDbContext _db;
    private readonly DdlService   _ddl;

    public RelationsService(AppDbContext db, DdlService ddl)
    {
        _db  = db;
        _ddl = ddl;
    }

    public async Task<List<RelationResponseDto>> GetAllAsync()
    {
        var relations = await _db.RelationMetas
            .OrderBy(r => r.ManyCollection)
            .ThenBy(r => r.ManyField)
            .ToListAsync();

        return await MapRelationsAsync(relations);
    }

    public async Task<List<RelationResponseDto>> GetByCollectionAsync(int collectionId)
    {
        var collection = await _db.CollectionMetas
            .FirstOrDefaultAsync(c => c.Id == collectionId);

        if (collection is null)
            throw new KeyNotFoundException("Collection not found");

        var relations = await _db.RelationMetas
            .Where(r => r.ManyCollection == collection.TableName
                     || r.OneCollection  == collection.TableName)
            .OrderBy(r => r.ManyCollection)
            .ThenBy(r => r.ManyField)
            .ToListAsync();

        return await MapRelationsAsync(relations);
    }

    // ── Private helpers ───────────────────────────────────────────

    private async Task<List<RelationResponseDto>> MapRelationsAsync(List<RelationMeta> relations)
    {
        var result = new List<RelationResponseDto>();

        foreach (var r in relations)
        {
            // جيب field meta عشان نعرف نوع الـ relation و junction info
            var fieldMeta = await _db.FieldMetas
                .FirstOrDefaultAsync(f =>
                    f.Name == r.ManyField &&
                    _db.CollectionMetas.Any(c =>
                        c.TableName == r.ManyCollection && c.Id == f.CollectionId));

            // جيب FK info من postgres مباشرة
            var fkInfo = await _ddl.GetForeignKeyInfoAsync(r.ManyCollection, r.ManyField);

            // junction info من field options (M2M فقط)
            string? junctionCollection   = null;
            string? junctionField        = null;
            string? relatedJunctionField = null;

            if ((fieldMeta?.Special == "m2m" || fieldMeta?.Special == "files")
                && !string.IsNullOrEmpty(fieldMeta?.Options))
            {
                try
                {
                    var opts = JsonSerializer.Deserialize<Dictionary<string, string>>(fieldMeta.Options);
                    opts?.TryGetValue("junctionCollection",   out junctionCollection);
                    opts?.TryGetValue("junctionField",        out junctionField);
                    opts?.TryGetValue("relatedJunctionField", out relatedJunctionField);
                }
                catch { }
            }

            result.Add(new RelationResponseDto
            {
                Collection        = r.ManyCollection,
                Field             = r.ManyField,
                RelatedCollection = r.OneCollection,

                Schema = new RelationSchemaDto
                {
                    // من postgres مباشرة
                    ConstraintName   = fkInfo?.ConstraintName,
                    Table            = fkInfo?.Table,
                    Column           = fkInfo?.Column,
                    ForeignKeySchema = fkInfo?.ForeignKeySchema,
                    ForeignKeyTable  = fkInfo?.ForeignKeyTable,
                    ForeignKeyColumn = fkInfo?.ForeignKeyColumn,
                    OnUpdate         = fkInfo?.OnUpdate,
                    OnDelete         = fkInfo?.OnDelete,

                    // M2M only
                    JunctionCollection   = junctionCollection,
                    JunctionField        = junctionField,
                    RelatedJunctionField = relatedJunctionField,
                },

                Meta = new RelationMetaResponseDto
                {
                    Id             = r.Id,
                    ManyCollection = r.ManyCollection,
                    ManyField      = r.ManyField,
                    OneCollection  = r.OneCollection,
                    OneField       = r.OneField,
                    OneDeselectAction = r.OnDeselect,     // من relation_metas
                    JunctionField     = junctionField,    // M2M only
                },
            });
        }

        return result;
    }
}
```

---

## الإصلاح الثامن — `FieldsService.cs` (CreateAsync)

في الـ `o2m` section:

```csharp
var onDelete = dto.Relation.OnDelete ?? "SET NULL";

await _ddl.AddForeignKeyColumnAsync(
    related.TableName, fkField, collection.TableName,
    "id", false, collection.PkType,
    onDelete);

_db.RelationMetas.Add(new RelationMeta
{
    ManyCollection = related.TableName,
    ManyField      = fkField,
    OneCollection  = collection.TableName,
    OneField       = sanitizedName,
    OnDelete       = onDelete,
    OnDeselect     = dto.Relation.OnDeselect,
});
```

في الـ `m2o` section:

```csharp
var onDelete = dto.Relation.OnDelete ?? "SET NULL";

await _ddl.AddForeignKeyColumnAsync(
    collection.TableName, sanitizedName, related.TableName,
    "id", dto.Meta?.Required ?? false, related.PkType,
    onDelete);

_db.RelationMetas.Add(new RelationMeta
{
    ManyCollection = collection.TableName,
    ManyField      = sanitizedName,
    OneCollection  = related.TableName,
    OnDelete       = onDelete,
    OnDeselect     = dto.Relation.OnDeselect,
});
```

---

## Sample Response النهائي

```json
{
  "collection": "comments",
  "field": "post_id",
  "related_collection": "posts",
  "schema": {
    "constraint_name": "comments_post_id_fkey",
    "table": "comments",
    "column": "post_id",
    "foreign_key_schema": "public",
    "foreign_key_table": "posts",
    "foreign_key_column": "id",
    "on_update": "NO ACTION",
    "on_delete": "SET NULL",
    "junction_collection": null,
    "junction_field": null,
    "related_junction_field": null
  },
  "meta": {
    "id": 1,
    "many_collection": "comments",
    "many_field": "post_id",
    "one_collection": "posts",
    "one_field": "comments",
    "one_deselect_action": "nullify",
    "junction_field": null
  }
}
```

---

## ترتيب التنفيذ

```
1. RelationMeta.cs           — أضف OnDelete و OnDeselect
2. AppDbContext.cs            — configure الحقلين
3. Migration                 — dotnet ef migrations add + update
4. DdlService.cs             — عدّل AddForeignKeyColumnAsync + أضف GetForeignKeyInfoAsync
5. RelationSchemaDto.cs      — استبدل بالكامل
6. RelationMetaResponseDto.cs — استبدل بالكامل
7. RelationsService.cs       — استبدل بالكامل (أضف DdlService dependency)
8. FieldsService.cs          — عدّل o2m و m2o في CreateAsync
```

> **تسجيل DdlService في RelationsService:** لازم تضيفه في `Program.cs` لو مش registered بالفعل كـ scoped — بس هو موجود بالفعل من قبل.
## Verification (2026-12-10)

All eight fixes are present in the current modular monolith:

| Fix | Where |
|---|---|
| `RelationSchemaDto` (FK constraint fields + junction trio) | `DataForge.DataModel/DTOs/RelationSchemaDto.cs` |
| `RelationMetaResponseDto` (`OneDeselectAction`, `JunctionField`) | `DataForge.DataModel/DTOs/RelationMetaResponseDto.cs` |
| `RelationMeta` entity (`OnDelete`, `OnDeselect`) | `DataForge.DataModel.Contracts/RelationMeta.cs` |
| `DdlService.AddForeignKeyColumnAsync` (FK-linked columns) | `DdlService.cs` |
| `DdlService.GetForeignKeyInfoAsync` (information_schema) | `DdlService.cs:420`, used by `RelationsService` |
| `RelationsService.MapRelationsAsync` (FK info, M2M junction pair derivation) | `RelationsService.cs` |
| `FieldsService.CreateAsync` writes the Directus-shaped relation rows | `FieldsService.cs` |
| Response envelope `{collection, field, relatedCollection, meta, schema}` | `GET /api/v1/relations`, `GET /api/v1/relations/{collectionId}` |

Live-confirmed by the M2O/filters work and the integration suite (`relation_metas` shapes,
`?fields=*.*` traversal). The namespace moved from `DataForge.Relations` to
`DataForge.DataModel` during the modular-monolith migration — the contract is unchanged.
