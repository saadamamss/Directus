using DataForge.SharedKernel;
using Microsoft.EntityFrameworkCore;

namespace DataForge.DataModel;

public class CollectionService
{
    private readonly DataModelDbContext _db;
    private readonly IdentifierSanitizerService _sanitizer;
    private readonly DdlService _ddl;
    private readonly DataModelCache _cache;

    public CollectionService(DataModelDbContext db, IdentifierSanitizerService sanitizer, DdlService ddl, DataModelCache cache)
    {
        _db = db;
        _sanitizer = sanitizer;
        _ddl = ddl;
        _cache = cache;
    }

    public async Task<CollectionResponseDto> CreateAsync(CreateCollectionDto dto)
    {
        var tableName = _sanitizer.BuildTableName(dto.Collection);

        var existing = await _db.CollectionMetas
            .FirstOrDefaultAsync(c => c.TableName == tableName);

        if (existing != null)
            throw new InvalidOperationException($"Collection \"{dto.Collection}\" already exists");

        var pkType = dto.Meta?.PkType ?? "auto-increment";
        var primaryKey = dto.Meta?.PrimaryKey ?? "id";

        await _ddl.CreateTableAsync(tableName, pkType);

        var collection = new CollectionMeta
        {
            Name = dto.Collection,
            TableName = tableName,
            Singleton = false,
            PrimaryKey = primaryKey,
            PkType = pkType,
        };

        _db.CollectionMetas.Add(collection);
        await _db.SaveChangesAsync();
        _cache.Invalidate();

        // Create FieldMeta for the primary key column (id)
        var pkFieldType = pkType switch
        {
            "auto-increment" => "INTEGER",
            "string" => "STRING",
            _ => "UUID"
        };

        _db.FieldMetas.Add(new FieldMeta
        {
            CollectionId = collection.Id,
            Name = _sanitizer.ToSnakeCase(primaryKey),
            Label = primaryKey.Equals("id", StringComparison.OrdinalIgnoreCase) ? "ID" : primaryKey,
            Type = pkFieldType,
            Required = true,
            SortOrder = 0,
            Hidden = true,
            Readonly = true,
            Searchable = false,
            Width = "full",
            IsSystem = true,
        });

        await CreateOptionalFieldsAsync(collection.Id, tableName, dto.Schema);

        // Return response
        return await BuildResponseAsync(collection.Id);
    }

    private async Task CreateOptionalFieldsAsync(int collectionId, string tableName, CollectionCreateSchemaDto? schema)
    {
        if (schema == null) return;

        if (schema.Status)
        {
            await _ddl.AddColumnAsync(tableName, "status", "BOOLEAN", false);
            _db.FieldMetas.Add(new FieldMeta
            {
                CollectionId = collectionId, Name = "status", Label = "Status",
                Type = "BOOLEAN", Required = false, SortOrder = 0,
                Hidden = false, Readonly = false, Searchable = false, Width = "full",
            });
        }

        if (schema.Sort)
        {
            await _ddl.AddColumnAsync(tableName, "sort", "INTEGER", false);
            _db.FieldMetas.Add(new FieldMeta
            {
                CollectionId = collectionId, Name = "sort", Label = "Sort",
                Type = "INTEGER", Required = false, SortOrder = 0,
                Hidden = true, Readonly = true, Searchable = false, Width = "full",
                IsSystem = true,
            });
        }

        if (schema.DateCreated)
        {
            await _ddl.AddColumnAsync(tableName, "created_at", "DATE", false);
            _db.FieldMetas.Add(new FieldMeta
            {
                CollectionId = collectionId, Name = "created_at", Label = "Created At",
                Type = "DATE", Required = false, SortOrder = 0,
                Hidden = true, Readonly = true, Searchable = false, Width = "full",
                IsSystem = true,
            });
        }

        if (schema.UserCreated)
        {
            await _ddl.AddColumnAsync(tableName, "created_by", "STRING", false);
            _db.FieldMetas.Add(new FieldMeta
            {
                CollectionId = collectionId, Name = "created_by", Label = "Created By",
                Type = "STRING", Required = false, SortOrder = 0,
                Hidden = true, Readonly = true, Searchable = false, Width = "full",
                IsSystem = true,
            });
        }

        if (schema.DateUpdated)
        {
            await _ddl.AddColumnAsync(tableName, "updated_at", "DATE", false);
            _db.FieldMetas.Add(new FieldMeta
            {
                CollectionId = collectionId, Name = "updated_at", Label = "Updated At",
                Type = "DATE", Required = false, SortOrder = 0,
                Hidden = true, Readonly = true, Searchable = false, Width = "full",
                IsSystem = true,
            });
        }

        if (schema.UserUpdated)
        {
            await _ddl.AddColumnAsync(tableName, "updated_by", "STRING", false);
            _db.FieldMetas.Add(new FieldMeta
            {
                CollectionId = collectionId, Name = "updated_by", Label = "Updated By",
                Type = "STRING", Required = false, SortOrder = 0,
                Hidden = true, Readonly = true, Searchable = false, Width = "full",
                IsSystem = true,
            });
        }

        await _db.SaveChangesAsync();
        _cache.Invalidate();
    }

    public async Task<List<CollectionResponseDto>> GetAllListAsync()
    {
        var collections = await _db.CollectionMetas
            .Include(c => c.Fields.OrderBy(f => f.SortOrder))
            .ToListAsync();

        var result = new List<CollectionResponseDto>();

        foreach (var c in collections)
        {
            result.Add(await BuildResponseFromEntityAsync(c));
        }

        return result;
    }

    public async Task<CollectionResponseDto> GetByIdAsync(int collectionId)
    {
        var collection = await _db.CollectionMetas
            .Include(c => c.Fields.OrderBy(f => f.SortOrder))
            .FirstOrDefaultAsync(c => c.Id == collectionId);

        if (collection == null) throw new KeyNotFoundException("Collection not found.");

        return await BuildResponseFromEntityAsync(collection);
    }

    public async Task DeleteAsync(int collectionId)
    {
        var collection = await _db.CollectionMetas
            .FirstOrDefaultAsync(c => c.Id == collectionId);

        if (collection == null) throw new KeyNotFoundException("Collection not found.");

        var fields = await _db.FieldMetas
            .Where(f => f.CollectionId == collectionId)
            .ToListAsync();

        var o2mFieldNames = fields.Where(f => f.Special == "o2m").Select(f => f.Name).ToHashSet();
        var m2mFieldNames = fields
            .Where(f => f.Special == "m2m" || f.Special == "files")
            .Select(f => f.Name)
            .ToHashSet();

        // All relation rows touching this collection, in either direction.
        var relations = await _db.RelationMetas
            .Where(r => r.ManyCollection == collection.TableName
                     || r.OneCollection == collection.TableName)
            .ToListAsync();

        var ownO2mRelations = new List<RelationMeta>();
        var ownM2mRelations = new List<RelationMeta>();
        var incomingRelations = new List<RelationMeta>();

        // Classify the "one side" rows. Own o2m/m2m/files aliases are safe to
        // tear down; anything else means another collection still points here.
        foreach (var rel in relations.Where(r =>
                     r.ManyCollection != collection.TableName
                     && r.OneCollection == collection.TableName))
        {
            if (rel.OneField != null && m2mFieldNames.Contains(rel.OneField))
            {
                ownM2mRelations.Add(rel);
                continue;
            }

            if (rel.OneField != null && o2mFieldNames.Contains(rel.OneField))
            {
                // An own o2m always has a system-created hidden m2o counterpart
                // on the child collection. A visible m2o there belongs to the
                // other collection (m2o + correspondingField), i.e. incoming.
                var childCollection = await _db.CollectionMetas
                    .FirstOrDefaultAsync(c => c.TableName == rel.ManyCollection);
                var childField = childCollection == null
                    ? null
                    : await _db.FieldMetas.FirstOrDefaultAsync(f =>
                        f.CollectionId == childCollection.Id
                        && f.Name == rel.ManyField
                        && f.Special == "m2o");

                if (childField == null || childField.Hidden)
                {
                    ownO2mRelations.Add(rel);
                    continue;
                }
            }

            incomingRelations.Add(rel);
        }

        // Fail before any DDL: half-applied schema drops are worse than a clear
        // conflict telling the user which relation fields to remove first.
        if (incomingRelations.Count > 0)
        {
            var sources = string.Join(", ", incomingRelations
                .Select(r => $"\"{r.ManyCollection}.{r.ManyField}\"")
                .Distinct());
            throw new InvalidOperationException(
                $"Collection \"{collection.Name}\" is referenced by {sources}. " +
                "Remove those relation fields before deleting the collection.");
        }

        // o2m fields: the real FK column and the hidden m2o field live on the
        // child collection, so both must be removed before the parent table goes.
        foreach (var rel in ownO2mRelations)
        {
            await _ddl.DropColumnAsync(rel.ManyCollection, rel.ManyField);

            var childCollection = await _db.CollectionMetas
                .FirstOrDefaultAsync(c => c.TableName == rel.ManyCollection);
            if (childCollection != null)
            {
                var hiddenChildField = await _db.FieldMetas
                    .FirstOrDefaultAsync(f => f.CollectionId == childCollection.Id
                        && f.Name == rel.ManyField
                        && f.Special == "m2o"
                        && f.Hidden == true);
                if (hiddenChildField != null)
                    _db.FieldMetas.Remove(hiddenChildField);
            }
        }

        // m2m / files: each owned alias points at a junction table. Drop the
        // junction (its FKs block the parent drop) and all of its relation rows.
        var junctionTables = ownM2mRelations
            .Select(r => r.ManyCollection)
            .Distinct()
            .ToList();

        foreach (var junctionTable in junctionTables)
        {
            var junctionRelations = await _db.RelationMetas
                .Where(r => r.ManyCollection == junctionTable)
                .ToListAsync();
            _db.RelationMetas.RemoveRange(junctionRelations);

            await _ddl.DropTableAsync(junctionTable);
        }

        _db.RelationMetas.RemoveRange(relations);

        await _ddl.DropTableAsync(collection.TableName);
        _db.CollectionMetas.Remove(collection);

        await _db.SaveChangesAsync();
        _cache.Invalidate();
    }

    private async Task<CollectionResponseDto> BuildResponseAsync(int collectionId)
    {
        var collection = await _db.CollectionMetas
            .Include(c => c.Fields.OrderBy(f => f.SortOrder))
            .FirstAsync(c => c.Id == collectionId);

        return await BuildResponseFromEntityAsync(collection);
    }

    private async Task<CollectionResponseDto> BuildResponseFromEntityAsync(CollectionMeta collection)
    {
        // اقرأ actual PK type من الـ PkType المخزّن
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
}
