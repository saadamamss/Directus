# DataForge — Schema Fix Plan

> ✅ **COMPLETED 2026-12-10** (verified)
>
> **Status:** DONE · **Priority:** MEDIUM · **Area:** backend · **Created:** 2026-05

## المشاكل المكتشفة (ملخص)

| # | المشكلة | الخطورة | الملف |
|---|---------|---------|-------|
| 1 | `FieldSchemaResponseDto` بترجع بيانات من in-memory dictionary مش من الـ DB الحقيقي | عالية | `FieldsService.cs` |
| 2 | `CollectionSchemaDto` فاضية تماماً — مفيش أي بيانات بترجع فيها | عالية | `CollectionSchemaDto.cs` |
| 3 | `GetByCollectionAsync` بيفلتر على `r.Id` بدل `collectionId` | عالية | `RelationsService.cs` |
| 4 | `DeleteAsync` في fields: الـ `DropColumnAsync` مش بتتعمل لو مفيش relation | متوسطة | `FieldsService.cs` |
| 5 | `DdlService.AddColumnAsync` بيقبل raw SQL type من غير validation كافية | متوسطة | `DdlService.cs` |
| 6 | `UpdateFieldAsync`: الـ `defaultChanged` logic غلطانة | منخفضة | `FieldsService.cs` |

---

## الإصلاح الأول — قراءة Schema حقيقي من PostgreSQL

### المشكلة
`MapToResponse` في `FieldsService` بتولد `FieldSchemaResponseDto.DbType` من الـ in-memory `FieldTypeSchema` dictionary، مش من خصائص الكولم الحقيقية في postgres. باقي الحقول (`DefaultValue`, `MaxLength`, `IsUnique`, `IsIndexed`) بتيجي من `field_metas` اللي هو metadata store وممكن يكون out of sync مع الـ actual DB.

### الحل
نضيف method في `DdlService` تقرأ column info من `information_schema.columns` و`pg_indexes`، وبعدين `MapToResponse` تستخدمها.

---

### الخطوة 1 — إضافة `ColumnInfo` record و `GetColumnInfoAsync` في `DdlService.cs`

أضف الكود ده **في آخر `DdlService.cs`** قبل closing brace:

```csharp
public record ColumnInfo(
    string DbType,
    string? DefaultValue,
    int? MaxLength,
    bool IsNullable,
    bool IsUnique,
    bool IsIndexed
);

public async Task<ColumnInfo?> GetColumnInfoAsync(string tableName, string columnName)
{
    var safe = _sanitizer.Sanitize(tableName, "table name");
    var safeCol = _sanitizer.Sanitize(columnName, "column name");

    // Column basic info from information_schema
    var sql = @"
        SELECT
            c.udt_name                          AS udt_name,
            c.data_type                         AS data_type,
            c.character_maximum_length          AS max_length,
            c.is_nullable                       AS is_nullable,
            c.column_default                    AS column_default
        FROM information_schema.columns c
        WHERE c.table_schema = 'public'
          AND c.table_name   = {0}
          AND c.column_name  = {1}";

    var row = await _db.Database
        .SqlQueryRaw<ColumnInfoRaw>(sql, safe, safeCol)
        .FirstOrDefaultAsync();

    if (row is null) return null;

    // Unique constraint check
    var uniqueSql = @"
        SELECT COUNT(*) FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
           AND tc.table_schema    = kcu.table_schema
        WHERE tc.constraint_type = 'UNIQUE'
          AND tc.table_schema    = 'public'
          AND tc.table_name      = {0}
          AND kcu.column_name    = {1}";

    var uniqueCount = await _db.Database
        .SqlQueryRaw<int>(uniqueSql, safe, safeCol)
        .FirstOrDefaultAsync();

    // Index check (excluding unique indexes counted above)
    var indexSql = @"
        SELECT COUNT(*) FROM pg_indexes
        WHERE schemaname = 'public'
          AND tablename  = {0}
          AND indexname  = {1}";

    var indexName = $"idx_{safe}_{safeCol}";
    var indexCount = await _db.Database
        .SqlQueryRaw<int>(indexSql, safe, indexName)
        .FirstOrDefaultAsync();

    // Build readable DbType
    var dbType = row.data_type.ToUpperInvariant() switch
    {
        "CHARACTER VARYING" => row.max_length.HasValue
            ? $"VARCHAR({row.max_length})"
            : "VARCHAR",
        "USER-DEFINED" => row.udt_name.ToUpperInvariant(),
        _ => row.data_type.ToUpperInvariant()
    };

    return new ColumnInfo(
        DbType:       dbType,
        DefaultValue: row.column_default,
        MaxLength:    row.max_length,
        IsNullable:   row.is_nullable == "YES",
        IsUnique:     uniqueCount > 0,
        IsIndexed:    indexCount > 0
    );
}

// Internal projection class — لازم يكون public عشان EF يقدر يعمله map
public class ColumnInfoRaw
{
    public string udt_name      { get; set; } = "";
    public string data_type     { get; set; } = "";
    public int?   max_length    { get; set; }
    public string is_nullable   { get; set; } = "YES";
    public string? column_default { get; set; }
}
```

---

### الخطوة 2 — تعديل `MapToResponse` في `FieldsService.cs`

**قبل:**
```csharp
private FieldResponseDto MapToResponse(FieldMeta field, string collectionName)
{
    string dbType = "";
    try
    {
        if (Enum.TryParse<FieldType>(field.Type, true, out var ft))
        {
            var td = FieldTypeSchema.GetDefinition(ft);
            dbType = td.DbType;
        }
    }
    catch { }

    return new FieldResponseDto
    {
        Collection = collectionName,
        Field = field.Name,
        Type = field.Type,
        Meta = new FieldMetaResponseDto { ... },
        Schema = new FieldSchemaResponseDto
        {
            DbType = dbType,
            DefaultValue = field.DefaultValue,
            MaxLength = field.MaxLength,
            IsUnique = field.IsUnique,
            IsIndexed = field.IsIndexed,
        },
    };
}
```

**استبدل بالكامل بـ:**
```csharp
private FieldResponseDto MapToResponse(FieldMeta field, string collectionName)
{
    // Fallback DbType من الـ enum — بيتستخدم بس لو column مش موجود في DB
    // (مثلاً ALIAS fields أو o2m alias)
    string fallbackDbType = "";
    try
    {
        if (Enum.TryParse<FieldType>(field.Type, true, out var ft))
            fallbackDbType = FieldTypeSchema.GetDefinition(ft).DbType;
    }
    catch { }

    return new FieldResponseDto
    {
        Collection = collectionName,
        Field = field.Name,
        Type = field.Type,
        Meta = new FieldMetaResponseDto
        {
            Id = field.Id,
            CollectionId = field.CollectionId,
            Name = field.Name,
            Label = field.Label,
            Required = field.Required,
            SortOrder = field.SortOrder,
            Hidden = field.Hidden,
            Readonly = field.Readonly,
            Searchable = field.Searchable,
            Width = field.Width,
            Note = field.Note,
            Interface = field.Interface,
            Special = field.Special,
            Options = field.OptionsData,
            IsSystem = field.IsSystem,
            CreatedAt = field.CreatedAt,
            UpdatedAt = field.UpdatedAt,
        },
        Schema = new FieldSchemaResponseDto
        {
            DbType = fallbackDbType,       // هيتعمله override في MapToResponseAsync
            DefaultValue = field.DefaultValue,
            MaxLength = field.MaxLength,
            IsNullable = !field.Required,  // حقل جديد — شوف الخطوة 3
            IsUnique = field.IsUnique,
            IsIndexed = field.IsIndexed,
        },
    };
}

// النسخة الـ async اللي بتقرأ من DB
private async Task<FieldResponseDto> MapToResponseAsync(
    FieldMeta field, string collectionName, string tableName)
{
    var dto = MapToResponse(field, collectionName);

    // ALIAS و o2m مفيهومش كولم حقيقي في الـ DB
    var isVirtual = field.Special == "o2m"
        || field.Special == "m2m"
        || field.Special == "files"
        || string.Equals(field.Type, "ALIAS", StringComparison.OrdinalIgnoreCase);

    if (!isVirtual)
    {
        var colInfo = await _ddl.GetColumnInfoAsync(tableName, field.Name);
        if (colInfo is not null)
        {
            dto.Schema.DbType       = colInfo.DbType;
            dto.Schema.DefaultValue = colInfo.DefaultValue;
            dto.Schema.MaxLength    = colInfo.MaxLength;
            dto.Schema.IsNullable   = colInfo.IsNullable;
            dto.Schema.IsUnique     = colInfo.IsUnique;
            dto.Schema.IsIndexed    = colInfo.IsIndexed;

            // Sync back إلى field_metas لو في اختلاف
            var dirty = false;
            if (field.MaxLength   != colInfo.MaxLength)   { field.MaxLength   = colInfo.MaxLength;   dirty = true; }
            if (field.IsUnique    != colInfo.IsUnique)    { field.IsUnique    = colInfo.IsUnique;     dirty = true; }
            if (field.IsIndexed   != colInfo.IsIndexed)   { field.IsIndexed   = colInfo.IsIndexed;   dirty = true; }
            if (dirty) field.UpdatedAt = DateTime.UtcNow;
        }
    }

    return dto;
}
```

> **ملاحظة:** الـ `dirty sync` اختياري — لو مش عايزه تحذفه وخلي `field_metas` كـ write-only store. لكن لو خليته، لازم تعمل `SaveChangesAsync` بعد كل `GetByIdAsync` و `GetAllAsync`.

---

### الخطوة 3 — إضافة `IsNullable` لـ `FieldSchemaResponseDto.cs`

**قبل:**
```csharp
public class FieldSchemaResponseDto
{
    public string DbType { get; set; } = string.Empty;
    public string? DefaultValue { get; set; }
    public int? MaxLength { get; set; }
    public bool IsUnique { get; set; }
    public bool IsIndexed { get; set; }
}
```

**بعد:**
```csharp
public class FieldSchemaResponseDto
{
    public string DbType { get; set; } = string.Empty;
    public string? DefaultValue { get; set; }
    public int? MaxLength { get; set; }
    public bool IsNullable { get; set; }
    public bool IsUnique { get; set; }
    public bool IsIndexed { get; set; }
}
```

---

### الخطوة 4 — تعديل كل استدعاءات `MapToResponse` في `FieldsService.cs`

كل مكان بيستدعي `MapToResponse(field, ...)` لازم يتحول لـ `MapToResponseAsync` ويتعمله `await`.

ابحث عن كل الأماكن دي:

**`GetByIdAsync`:**
```csharp
// قبل
return MapToResponse(field, collection.Name);

// بعد
return await MapToResponseAsync(field, collection.Name, collection.TableName);
```

**`CreateAsync`** (السطر اللي في آخره):
```csharp
// قبل
return MapToResponse(field, collection.Name);

// بعد
return await MapToResponseAsync(field, collection.Name, collection.TableName);
```

**`UpdateAsync`:**
```csharp
// قبل
return MapToResponse(field, collection.Name);

// بعد
return await MapToResponseAsync(field, collection.Name, collection.TableName);
```

**`GetAllAsync`** — اللي بيبني list من fields:
```csharp
// قبل
return fields.Select(f => MapToResponse(f, collection.Name)).ToList();

// بعد
var result = new List<FieldResponseDto>();
foreach (var f in fields)
    result.Add(await MapToResponseAsync(f, collection.Name, collection.TableName));
return result;
```

---

## الإصلاح الثاني — `CollectionSchemaDto` فاضية

### المشكلة
`CollectionSchemaDto` class فاضية تماماً، والـ `CollectionResponseDto.Schema` بيرجع `{}` دايماً.

### الحل

**`Collections/DTOs/CollectionSchemaDto.cs` — استبدل المحتوى كله:**
```csharp
namespace DataForge.Collections.DTOs;

public class CollectionSchemaDto
{
    /// <summary>اسم الجدول الحقيقي في الـ DB</summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>نوع الـ primary key column في الـ DB</summary>
    public string PrimaryKeyType { get; set; } = string.Empty;
}
```

**`Collections/CollectionService.cs` — عدّل `BuildResponseFromEntityAsync`:**
```csharp
private async Task<CollectionResponseDto> BuildResponseFromEntityAsync(CollectionMeta collection)
{
    // اقرأ actual PK type من information_schema
    string pkDbType = collection.PkType switch
    {
        "auto-increment" => "integer",
        "string"         => "character varying",
        _                => "uuid"
    };

    // تحقق من information_schema إن الجدول فعلاً موجود
    var tableExists = await _ddl.TableExistsAsync(collection.TableName);

    return new CollectionResponseDto
    {
        Collection = collection.Name,
        Meta = new CollectionMetaDto
        {
            Id         = collection.Id,
            Name       = collection.Name,
            TableName  = collection.TableName,
            Singleton  = collection.Singleton,
            PrimaryKey = collection.PrimaryKey,
            PkType     = collection.PkType,
            CreatedAt  = collection.CreatedAt,
            UpdatedAt  = collection.UpdatedAt,
        },
        Schema = new CollectionSchemaDto
        {
            Name           = tableExists ? collection.TableName : "",
            PrimaryKeyType = pkDbType,
        },
    };
}
```

> **ملاحظة:** لو عايز `Schema` أقوى، ممكن تضيف `ColumnCount` وتجيبه من `information_schema.columns`. لكن ده optional.

---

## الإصلاح الثالث — `GetByCollectionAsync` في `RelationsService.cs`

### المشكلة
```csharp
// كود غلط — بيفلتر على Id مش على collection
var relations = await _db.RelationMetas
    .Where(r => r.Id == collectionId)
    ...
```

### الحل

**استبدل `GetByCollectionAsync` بالكامل:**
```csharp
public async Task<List<RelationResponseDto>> GetByCollectionAsync(int collectionId)
{
    // 1. جيب الـ collection عشان نعرف tableName
    var collection = await _db.CollectionMetas
        .FirstOrDefaultAsync(c => c.Id == collectionId);

    if (collection is null)
        throw new KeyNotFoundException("Collection not found");

    // 2. جيب كل relations اللي بتخص الكولكشن ده (many side أو one side)
    var relations = await _db.RelationMetas
        .Where(r => r.ManyCollection == collection.TableName
                 || r.OneCollection  == collection.TableName)
        .OrderBy(r => r.ManyCollection)
        .ThenBy(r => r.ManyField)
        .ToListAsync();

    var result = new List<RelationResponseDto>();

    foreach (var r in relations)
    {
        string? type = null;
        string? junctionCollection = null;
        string? junctionField = null;
        string? relatedJunctionField = null;

        var fieldMeta = await _db.FieldMetas
            .FirstOrDefaultAsync(f => f.Name == r.ManyField
                                   && _db.CollectionMetas
                                         .Any(c => c.TableName == r.ManyCollection
                                                && c.Id == f.CollectionId));

        type = fieldMeta?.Special;

        if ((fieldMeta?.Special == "m2m" || fieldMeta?.Special == "files")
            && !string.IsNullOrEmpty(fieldMeta?.Options))
        {
            try
            {
                var opts = JsonSerializer.Deserialize<Dictionary<string, string>>(fieldMeta.Options);
                if (opts != null)
                {
                    opts.TryGetValue("junctionCollection",   out junctionCollection);
                    opts.TryGetValue("junctionField",        out junctionField);
                    opts.TryGetValue("relatedJunctionField", out relatedJunctionField);
                }
            }
            catch { }
        }

        result.Add(new RelationResponseDto
        {
            Collection        = r.ManyCollection,
            Field             = r.ManyField,
            RelatedCollection = r.OneCollection,
            Meta = new RelationMetaResponseDto
            {
                Id             = r.Id,
                ManyCollection = r.ManyCollection,
                ManyField      = r.ManyField,
                OneCollection  = r.OneCollection,
                OneField       = r.OneField,
            },
            Schema = new RelationSchemaDto
            {
                Type                 = type,
                JunctionCollection   = junctionCollection,
                JunctionField        = junctionField,
                RelatedJunctionField = relatedJunctionField,
            },
        });
    }

    return result;
}
```

---

## الإصلاح الرابع — `DeleteAsync` في `FieldsService.cs` (الـ else branch)

### المشكلة
الكود الحالي:
```csharp
else
{
    var relation = await _db.RelationMetas.FirstOrDefaultAsync(...);
    if (relation != null)
    {
        _db.RelationMetas.Remove(relation);
        await _ddl.DropColumnAsync(collection.TableName, field.Name); // ← جوا الـ if فقط!
    }
}
_db.FieldMetas.Remove(field); // metadata بتتحذف دايماً
```
لو field عادي بدون relation، الكولم الحقيقي بيفضل في الـ DB وبس الـ metadata بتتحذف.

### الحل

استبدل الـ `else` branch بالكامل:
```csharp
else
{
    // حذف أي relation موجودة (defensive)
    var relation = await _db.RelationMetas
        .FirstOrDefaultAsync(r => r.ManyCollection == collection.TableName
                               && r.ManyField == field.Name);
    if (relation != null)
        _db.RelationMetas.Remove(relation);

    // حذف الكولم الحقيقي دايماً — سواء في relation أو لأ
    // ALIAS و o2m مفيهومش كولم حقيقي
    var isVirtual = field.Special == "o2m"
        || field.Special == "m2m"
        || field.Special == "files"
        || string.Equals(field.Type, "ALIAS", StringComparison.OrdinalIgnoreCase);

    if (!isVirtual)
        await _ddl.DropColumnAsync(collection.TableName, field.Name);
}
```

---

## الإصلاح الخامس — `UpdateFieldAsync`: تصحيح `defaultChanged` logic

### المشكلة
```csharp
// السطر ده مش صح — بيقارن القيمة بعد ما اتحدثت بنفسها
var defaultChanged = dto.Schema.DefaultValue is not null && newDefault != field.DefaultValue;
```
المشكلة إن `field.DefaultValue` اتعدّل قبل السطر ده بـ 3 أسطر:
```csharp
if (dto.Schema.DefaultValue is not null)
    field.DefaultValue = newDefault; // ← اتعدّل هنا
```
فـ `defaultChanged` هتبقى `false` دايماً.

### الحل

احفظ القيمة القديمة **قبل** ما تعدّلها:
```csharp
if (dto.Schema is not null)
{
    // ← احفظ القيمة القديمة هنا
    var oldDefault = field.DefaultValue;

    if (dto.Schema.MaxLength is not null)
        field.MaxLength = dto.Schema.MaxLength.Value;

    var newDefault = dto.Schema.DefaultValue is not null
        ? (string.IsNullOrEmpty(dto.Schema.DefaultValue) ? null : dto.Schema.DefaultValue)
        : null;

    if (dto.Schema.DefaultValue is not null)
        field.DefaultValue = newDefault;

    if (dto.Schema.IsUnique is not null)
        field.IsUnique = dto.Schema.IsUnique.Value;

    if (dto.Schema.IsIndexed is not null)
        field.IsIndexed = dto.Schema.IsIndexed.Value;

    // ← المقارنة الصحيحة مع القيمة القديمة
    var defaultChanged = dto.Schema.DefaultValue is not null && newDefault != oldDefault;

    var needsDdl = dto.Schema.DataType is not null
        || dto.Schema.MaxLength is not null
        || defaultChanged
        || dto.Schema.IsUnique is not null
        || dto.Schema.IsIndexed is not null;

    if (needsDdl)
    {
        var dbType = dto.Schema.DataType;
        if (dbType is null && dto.Schema.MaxLength is not null
            && Enum.TryParse<FieldType>(field.Type, true, out var ft))
        {
            dbType = FieldTypeSchema.GetDefinition(ft).DbType;
        }

        await _ddl.AlterColumnAsync(
            collection.TableName,
            field.Name,
            dbType,
            defaultChanged ? newDefault : null,
            dto.Schema.IsUnique,
            dto.Schema.IsIndexed,
            dto.Schema.IsIndexed ?? false);
    }
}
```

---

## الإصلاح السادس — `DdlService.AddColumnAsync` Type Validation

### المشكلة
لو الفرونت بعت `Schema.DataType` بقيمة غريبة أو unsafe، الكود بيعمل `ToUpperInvariant()` ويحطها في الـ SQL مباشرة في الـ fallback path:
```csharp
dbType = fieldTypeStr.ToUpperInvariant(); // ← مفيش validation
```

### الحل

أضف whitelist للـ allowed raw SQL types في الـ fallback:

```csharp
// في AddColumnAsync، استبدل الـ else block:
else
{
    var lower = fieldTypeStr.ToLowerInvariant();

    // Whitelist of allowed raw PostgreSQL types
    var allowedRawTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "text", "integer", "bigint", "smallint", "boolean", "uuid",
        "date", "timestamp", "timestamptz", "numeric", "real",
        "double precision", "json", "jsonb",
        "character varying", "varchar"
    };

    if (lower.StartsWith("varchar(") || lower.StartsWith("character varying(")
        || lower.StartsWith("numeric("))
    {
        // Allow parameterized types like VARCHAR(100), NUMERIC(10,2)
        dbType = fieldTypeStr.ToUpperInvariant();
    }
    else if (allowedRawTypes.Contains(lower))
    {
        dbType = lower == "character varying"
            ? (maxLength.HasValue ? $"VARCHAR({maxLength.Value})" : "VARCHAR(255)")
            : fieldTypeStr.ToUpperInvariant();
    }
    else
    {
        throw new ArgumentException($"Unsupported field type: \"{fieldTypeStr}\"");
    }
}
```

---

## ترتيب التنفيذ الموصى به

```
1. FieldSchemaResponseDto.cs      — أضف IsNullable
2. CollectionSchemaDto.cs         — إضافة الحقول
3. DdlService.cs                  — أضف ColumnInfo + GetColumnInfoAsync + Type whitelist
4. CollectionService.cs           — عدّل BuildResponseFromEntityAsync
5. FieldsService.cs               — أضف MapToResponseAsync + عدّل كل الاستدعاءات
                                  — صلح DeleteAsync else branch
                                  — صلح UpdateFieldAsync defaultChanged
6. RelationsService.cs            — صلح GetByCollectionAsync
```

---

## ملاحظات مهمة

**Performance:** `GetColumnInfoAsync` بتعمل 3 queries لكل field. لو عندك collection بـ 20 field، `GetAllAsync` هتعمل ~60 query. لو ده مشكلة، ممكن تعمل batch query تجيب كل columns لجدول معين في query واحدة وتعمل لها cache بـ `Dictionary<string, ColumnInfo>`.

**ALIAS fields:** الـ ALIAS و o2m و m2m و files مفيهومش actual DB column، فـ `MapToResponseAsync` بيعملها skip من الـ DB lookup وبيرجع `Schema` فاضية (أو بـ `DbType = "ALIAS"`). ده سلوك صح.

**`field_metas` كـ write-through cache:** بعد الإصلاح، الـ `field_metas` بيشتغل كـ metadata store للـ UI preferences (Hidden, Readonly, Interface, Width, etc.) والـ DB هو المصدر الحقيقي للـ schema. الـ sync-back اللي في `MapToResponseAsync` بيضمن إن الاتنين متزامنين.
---

## Result (2026-12-10)

All six fixes are in the modular monolith; the two leftovers recorded in Known Issues were
fixed in this session.

| # | Fix | Where |
|---|---|---|
| 1 | Field schema read from the real column (`ColumnInfo` + `GetColumnInfoAsync`, `MapToResponseAsync` with sync-back) | `DdlService.GetColumnInfoAsync`, `FieldsService.MapToResponseAsync` |
| 2 | `CollectionSchemaDto` has `Name` + `PrimaryKeyType` | `DTOs/CollectionSchemaDto.cs` |
| 3 | `GetByCollectionAsync` filters on `ManyCollection`/`OneCollection` (not `Id`) | `RelationsService.cs:27` |
| 4 | Field delete always drops the real column (virtual specials skipped) | `FieldsService.DeleteAsync` else-branch |
| 5 | **Default can be cleared** — `AlterColumnAsync` takes an explicit `changeDefault` flag and emits `DROP DEFAULT` when the new value is empty; `FieldsService` passes `defaultChanged` | `DdlService.AlterColumnAsync`, `FieldsService.UpdateAsync` |
| 6 | **Raw DDL type validation** — anchored whitelist (`ResolveRawSqlType`) used by both `AddColumnAsync` and `AlterColumnAsync`; parameterised forms are full-match only (`varchar(n)`, `character varying(n)`, `numeric(p[,s])`) and `maxLength` is range-checked | `DdlService.ResolveRawSqlType` |

### Extra hardening (same change)

- `SET DEFAULT` values are no longer concatenated raw: SQL expressions are limited to
  `CURRENT_DATE`, `CURRENT_TIMESTAMP`, `LOCALTIMESTAMP`, `now()`, `gen_random_uuid()`;
  every other value becomes an escaped string literal. This also fixes a regression where
  re-applying a `CURRENT_DATE` default via PATCH produced an invalid quoted date.

### Verification

- `dotnet build DataForge.slnx` — 0 errors.
- Integration suite — **11/11** (2 new `FieldSchemaTests`: default clear + re-apply, invalid/unknown/valid raw types).
- Arch walls — 4/4.
- Live API: PATCH `defaultValue: ""` → 200 and `schema.defaultValue` becomes `null`;
  PATCH back to `CURRENT_DATE` → 200 and the column default returns; `varchar(10); DROP TABLE x` → **400**;
  unknown type → **400**; `VARCHAR(42)` → 200. Temp collection deleted afterwards, no `[ERR]` in the log.

### Recorded, not fixed

- **Create path still accepts a raw SQL default expression** (`AddColumnAsync` interpolates
  `schema.defaultValue` into `DEFAULT <expr>`). Update is hardened; create is not. A user-supplied
  expression there is inside the DDL grammar.
