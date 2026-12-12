# API Response & Request Refactor Plan

> ✅ **COMPLETED** — archived 2026-11-11. The `{collection, meta, schema}` contract is implemented in backend DTOs and consumed by the frontend. See `docs/FORMATS.md` for the live response shape.

## Goal

Standardize all API responses and request payloads for **collections**, **fields**, and **relations** into a consistent `{collection, meta, schema}` shape. This eliminates the current flat/random format and prepares the system for future complex features.

## The Contract

### Collection
```json
{
  "collection": "posts",
  "meta": {
    "id": "uuid",
    "name": "posts",
    "tableName": "col_posts",
    "singleton": false,
    "primaryKey": "id",
    "pkType": "uuid",
    "createdAt": "ISO8601",
    "updatedAt": "ISO8601"
  },
  "schema": {
    "itemsCount": 5,
    "fields": [ /* array of field response objects (see below) */ ]
  }
}
```

### Field
```json
{
  "collection": "posts",
  "field": "title",
  "type": "STRING",
  "meta": {
    "id": "uuid",
    "collectionId": "uuid",
    "name": "title",
    "label": "Title",
    "required": true,
    "sortOrder": 1,
    "hidden": false,
    "readonly": false,
    "searchable": true,
    "width": "full",
    "note": null,
    "interface": "input",
    "special": null,
    "options": { ... },
    "isSystem": false,
    "createdAt": "ISO8601",
    "updatedAt": "ISO8601"
  },
  "schema": {
    "dbType": "VARCHAR(255)",
    "defaultValue": null,
    "maxLength": null,
    "isUnique": false,
    "isIndexed": false
  }
}
```

### Relation
```json
{
  "collection": "col_posts",
  "field": "author_id",
  "relatedCollection": "col_users",
  "meta": {
    "id": "uuid",
    "manyCollection": "col_posts",
    "manyField": "author_id",
    "oneCollection": "col_users",
    "oneField": null
  },
  "schema": {
    "type": "m2o",
    "junctionCollection": null,
    "junctionField": null,
    "relatedJunctionField": null
  }
}
```

## Phase Breakdown (Backend First, Then Frontend)

---

## PHASE 1 — Collection Response/Request DTOs (Backend)

### 1A. Create CollectionSchemaDto

**File:** `backend/Collections/DTOs/CollectionSchemaDto.cs`
```csharp
namespace DataForge.Collections.DTOs;

public class CollectionSchemaDto
{
    public int ItemsCount { get; set; }
    public List<object>? Fields { get; set; }  // field response objects after Phase 2
}
```

### 1B. Create CollectionMetaDto

**File:** `backend/Collections/DTOs/CollectionMetaDto.cs`
```csharp
namespace DataForge.Collections.DTOs;

public class CollectionMetaDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string TableName { get; set; } = string.Empty;
    public bool Singleton { get; set; }
    public string PrimaryKey { get; set; } = "id";
    public string PkType { get; set; } = "uuid";
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
```

### 1C. Create CollectionResponseDto (new shape)

**File:** `backend/Collections/DTOs/CollectionResponseDto.cs`
- Replace current flat `CollectionResponseDto` with the structured version
- Keep existing file but change shape

```csharp
namespace DataForge.Collections.DTOs;

public class CollectionResponseDto
{
    public string Collection { get; set; } = string.Empty;   // collection name
    public CollectionMetaDto Meta { get; set; } = null!;
    public CollectionSchemaDto Schema { get; set; } = null!;
}
```

### 1D. Update CreateCollectionDto (request payload)

**File:** `backend/Collections/DTOs/CreateCollectionDto.cs`

**Current:** flat properties mixed together
**New:** organized into meta and schema

```csharp
public class CreateCollectionDto
{
    [Required]
    [StringLength(50, MinimumLength = 2)]
    public string Collection { get; set; } = string.Empty;   // "collection" field

    public CollectionCreateMetaDto? Meta { get; set; }
    public CollectionCreateSchemaDto? Schema { get; set; }
}

public class CollectionCreateMetaDto
{
    public string PrimaryKey { get; set; } = "id";
    public string PkType { get; set; } = "uuid";
}

public class CollectionCreateSchemaDto
{
    public bool Status { get; set; } = false;
    public bool Sort { get; set; } = false;
    public bool DateCreated { get; set; } = false;
    public bool UserCreated { get; set; } = false;
    public bool DateUpdated { get; set; } = false;
    public bool UserUpdated { get; set; } = false;
}
```

### 1E. Remove CollectionListDto (no longer needed — list also returns structured shape)

Delete `CollectionListDto.cs` — list endpoint will return `List<CollectionResponseDto>`.

### 1F. Update CollectionService

**File:** `backend/Collections/CollectionService.cs`

Changes:
- `CreateAsync`: accept `CreateCollectionDto`, map `dto.Collection` → `dto.Meta` / `dto.Schema`, return `CollectionResponseDto`
- `GetAllListAsync`: return `List<CollectionResponseDto>` instead of `List<CollectionListDto>`
- `GetByIdAsync`: return `CollectionResponseDto`
- `GetAllAsync`: update to return `List<CollectionResponseDto>` (or remove if unused)

Map logic:
```
Collection meta = {
    Id = entity.Id,
    Name = entity.Name,
    TableName = entity.TableName,
    Singleton = entity.Singleton,
    PrimaryKey = entity.PrimaryKey,
    PkType = entity.PkType,
    CreatedAt = entity.CreatedAt,
    UpdatedAt = entity.UpdatedAt
}

Collection schema = {
    ItemsCount = count,
    Fields = entity.Fields.Select(f => MapToFieldResponse(f)).ToList()
    // fields populated after Phase 2
}
```

Construction:
```csharp
new CollectionResponseDto
{
    Collection = collection.Name,
    Meta = new CollectionMetaDto { ... },
    Schema = new CollectionSchemaDto
    {
        ItemsCount = count,
        Fields = collection.Fields?.Select(f => /* field response */).ToList()
    }
}
```

### 1G. Update CollectionController

**File:** `backend/Collections/CollectionController.cs`

- `Create`: change response generic from `CollectionMeta` to `CollectionResponseDto`
- `GetAll`: change from `List<CollectionListDto>` to `List<CollectionResponseDto>`
- `GetById`: change from `CollectionMeta` to `CollectionResponseDto`

---

## PHASE 2 — Field Response DTOs (Backend)

### 2A. Create FieldMetaDto (response)

**File:** `backend/Fields/DTOs/FieldMetaDto.cs`
(rename existing `FieldMetaDto` used in request → `FieldMetaPayloadDto` to avoid confusion)

The **response** `FieldMetaDto`:
```csharp
public class FieldMetaDto
{
    public Guid Id { get; set; }
    public Guid CollectionId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Label { get; set; } = string.Empty;
    public bool Required { get; set; }
    public int SortOrder { get; set; }
    public bool Hidden { get; set; }
    public bool Readonly { get; set; }
    public bool Searchable { get; set; }
    public string Width { get; set; } = "full";
    public string? Note { get; set; }
    public string? Interface { get; set; }
    public string? Special { get; set; }
    public object? Options { get; set; }   // deserialized JSON
    public bool IsSystem { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
```

### 2B. Create FieldSchemaDto (response)

Rename the existing `FieldSchemaDto` (currently used in request) to `FieldSchemaPayloadDto`.

Create a **response** `FieldSchemaDto`:
```csharp
public class FieldSchemaDto
{
    public string DbType { get; set; } = string.Empty;
    public string? DefaultValue { get; set; }
    public int? MaxLength { get; set; }
    public bool IsUnique { get; set; }
    public bool IsIndexed { get; set; }
}
```

### 2C. Create FieldResponseDto

**File:** `backend/Fields/DTOs/FieldResponseDto.cs`
```csharp
public class FieldResponseDto
{
    public string Collection { get; set; } = string.Empty;  // collection name
    public string Field { get; set; } = string.Empty;       // field name
    public string Type { get; set; } = string.Empty;        // field type
    public FieldMetaDto Meta { get; set; } = null!;
    public FieldSchemaDto Schema { get; set; } = null!;
    public object? Relation { get; set; }                   // relation info if applicable
}
```

### 2D. Rename Existing Request DTOs

Current `FieldMetaDto` (request) → `FieldMetaPayloadDto`
Current `FieldSchemaDto` (request) → `FieldSchemaPayloadDto`

This avoids naming collisions with the response DTOs.

### 2E. Update FieldsService

**File:** `backend/Fields/FieldsService.cs`

Changes:
- `CreateAsync`: return `FieldResponseDto`
- `GetByIdAsync`: return `FieldResponseDto`
- `GetAllAsync`: return `List<FieldResponseDto>`
- `GetAllFieldsAsync`: return `List<FieldResponseDto>`
- `UpdateAsync`: return `FieldResponseDto`

Add a mapping helper:
```csharp
private FieldResponseDto MapToResponse(FieldMeta field, string collectionName)
{
    var typeDef = FieldTypeSchema.GetDefinition(Enum.Parse<FieldType>(field.Type));
    return new FieldResponseDto
    {
        Collection = collectionName,
        Field = field.Name,
        Type = field.Type,
        Meta = new FieldMetaDto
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
            UpdatedAt = field.UpdatedAt
        },
        Schema = new FieldSchemaDto
        {
            DbType = typeDef.DbType,
            DefaultValue = field.DefaultValue,
            MaxLength = field.MaxLength,
            IsUnique = field.IsUnique,
            IsIndexed = field.IsIndexed
        }
    };
}
```

### 2F. Update FieldsController

**File:** `backend/Fields/FieldsController.cs`

- All response generics change from `FieldMeta` to `FieldResponseDto`
- `Create`: return `FieldResponseDto`
- `GetAll` (by collection): return `List<FieldResponseDto>`
- `GetAllFields` (global): return `List<FieldResponseDto>`
- `GetById`: return `FieldResponseDto`
- `Update`: return `FieldResponseDto`

---

## PHASE 3 — Relation Response DTOs (Backend)

### 3A. Create RelationMetaDto (response)

Rename existing `RelationMetaDto` to differentiate. Keep current fields but add new structured wrapper.

Actually, the current `RelationMetaDto` is:
```csharp
public class RelationMetaDto
{
    public Guid Id { get; set; }
    public string ManyCollection { get; set; }
    public string ManyField { get; set; }
    public string OneCollection { get; set; }
    public string? OneField { get; set; }
}
```

This becomes the response `meta` — so rename the *file* and class if needed.

### 3B. Create RelationSchemaDto (response)

```csharp
public class RelationSchemaDto
{
    public string? Type { get; set; }  // "m2o", "o2m", "m2m", "files", "file"
    public string? JunctionCollection { get; set; }
    public string? JunctionField { get; set; }
    public string? RelatedJunctionField { get; set; }
}
```

### 3C. Create RelationResponseDto

```csharp
public class RelationResponseDto
{
    public string Collection { get; set; } = string.Empty;
    public string Field { get; set; } = string.Empty;
    public string RelatedCollection { get; set; } = string.Empty;
    public RelationMetaResponseDto Meta { get; set; } = null!;
    public RelationSchemaDto Schema { get; set; } = null!;
}
```

Where `RelationMetaResponseDto` contains the current flat `RelationMetaDto` fields:
```csharp
public class RelationMetaResponseDto
{
    public Guid Id { get; set; }
    public string ManyCollection { get; set; }
    public string ManyField { get; set; }
    public string OneCollection { get; set; }
    public string? OneField { get; set; }
}
```

### 3D. Update RelationsService

**File:** `backend/Relations/RelationsService.cs`

Return `List<RelationResponseDto>` instead of `List<RelationMetaDto>`.

The schema.type needs to be derived from context. Since `RelationMeta` doesn't store the type directly, look it up from the `FieldMeta.Special` on the `ManyField` in the `ManyCollection`:

```csharp
var fieldMeta = await _db.FieldMetas
    .FirstOrDefaultAsync(f => f.Name == r.ManyField 
        && f.Collection.TableName == r.ManyCollection);
var special = fieldMeta?.Special;

// Parse junction info from field options if m2m/files
```

Mapping:
```
RelationResponseDto = {
    Collection = r.ManyCollection,
    Field = r.ManyField,
    RelatedCollection = r.OneCollection,
    Meta = { ... from RelationMeta },
    Schema = {
        Type = special (m2o/o2m/m2m/files/file),
        JunctionCollection = ...,
        JunctionField = ...,
        RelatedJunctionField = ...
    }
}
```

### 3E. Update RelationsController

**File:** `backend/Relations/RelationsController.cs`

Change response from `List<RelationMetaDto>` to `List<RelationResponseDto>`.

---

## PHASE 4 — Update CollectionService to embed Field responses

After Phase 2 is done, update `CollectionService` so the `CollectionResponseDto.Schema.Fields` array contains `FieldResponseDto` objects instead of raw `FieldMeta` entities.

---

## PHASE 5 — Frontend Types Update

### 5A. Update `src/types/api.ts`

Replace `Collection` with new shape:
```typescript
export interface CollectionMeta {
  id: string;
  name: string;
  tableName: string;
  singleton: boolean;
  primaryKey: string;
  pkType: string;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionSchema {
  itemsCount: number;
  fields?: FieldResponse[];
}

export interface CollectionResponse {
  collection: string;
  meta: CollectionMeta;
  schema: CollectionSchema;
}

// CreateCollection payload now organized
export interface CreateCollectionMetaPayload {
  primaryKey?: string;
  pkType?: "auto-increment" | "uuid" | "string";
}

export interface CreateCollectionSchemaPayload {
  status?: boolean;
  sort?: boolean;
  dateCreated?: boolean;
  userCreated?: boolean;
  dateUpdated?: boolean;
  userUpdated?: boolean;
}

export interface CreateCollectionPayload {
  collection: string;
  meta?: CreateCollectionMetaPayload;
  schema?: CreateCollectionSchemaPayload;
}

// Keep backward compat aliases if needed, or update all consumers
```

### 5B. Update `src/lib/api/fields.ts`

Replace `Field` interface with `FieldResponse` (new shape):
```typescript
export interface FieldMeta {
  id: string;
  collectionId: string;
  name: string;
  label: string;
  required: boolean;
  sortOrder: number;
  hidden: boolean;
  readonly: boolean;
  searchable: boolean;
  width: string;
  note: string | null;
  interface: string | null;
  special: string | null;
  options: Record<string, unknown> | null;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FieldSchema {
  dbType: string;
  defaultValue: string | null;
  maxLength: number | null;
  isUnique: boolean;
  isIndexed: boolean;
}

export interface FieldResponse {
  collection: string;
  field: string;
  type: string;
  meta: FieldMeta;
  schema: FieldSchema;
  relation?: RelationDto | null;
}
```

Rename existing request DTOs to `*Payload`:
```typescript
export interface FieldMetaPayload { ... }  // was FieldMetaDto
export interface FieldSchemaPayload { ... }  // was FieldSchemaDto
export interface CreateFieldPayload { ... }  // keep same, just update references
export interface UpdateFieldPayload { ... }  // keep same
```

### 5C. Update `src/lib/api/relations.ts`

```typescript
export interface RelationMeta {
  id: string;
  manyCollection: string;
  manyField: string;
  oneCollection: string;
  oneField: string | null;
}

export interface RelationSchema {
  type: string | null;
  junctionCollection: string | null;
  junctionField: string | null;
  relatedJunctionField: string | null;
}

export interface RelationResponse {
  collection: string;
  field: string;
  relatedCollection: string;
  meta: RelationMeta;
  schema: RelationSchema;
}
```

---

## PHASE 6 — Frontend API Layer Update

### 6A. Update `src/lib/api/collections.ts`

- `fetchCollections`: return type changes from `Collection[]` to `CollectionResponse[]`
- `fetchCollection`: return type changes from `Collection` to `CollectionResponse`
- `createCollection`: no longer sends flat payload, sends structured `CreateCollectionPayload`
- Update all property access patterns (e.g., `collection.id` → `collection.meta.id`, `collection.name` → `collection.meta.name`)

### 6B. Update `src/lib/api/fields.ts`

- `fetchFields`: return type changes from `Field[]` to `FieldResponse[]`
- `fetchField`: return type changes from `Field` to `FieldResponse`
- `createField`: return type changes to `FieldResponse`
- `updateField`: return type changes to `FieldResponse`

### 6C. Update `src/lib/api/relations.ts`

- `fetchRelations`: return type changes from `RelationMeta[]` to `RelationResponse[]`

---

## PHASE 7 — Frontend React Query Hooks Update

### 7A. Update `src/lib/query/hooks/collections.ts`

- `useCollections()`: return type from `Collection[]` to `CollectionResponse[]`
- `useCollection(id)`: return type from `Collection` to `CollectionResponse`
- `useCreateCollection()`: payload remains `CreateCollectionPayload`

### 7B. Update `src/lib/query/hooks/fields.ts`

- `useFields(collectionId?)`: return type from `Field[]` to `FieldResponse[]`
- `useField(...)`: return type from `Field` to `FieldResponse`
- `useCreateField(...) / useUpdateField(...)`: mutation types unchanged, response changes
- `useReorderFields(...)`: optimistic update logic must work with new shape

### 7C. Update `src/lib/query/hooks/items.ts`

No changes needed — items are already dynamic payloads and are unaffected by this refactor.

---

## PHASE 8 — Frontend Component Adaptation

Every component that accesses collection, field, or relation data must be updated.

### Access Pattern Changes:

**Collections:**
```
OLD: collection.id, collection.name, collection.tableName, collection.itemsCount, collection.fields
NEW: collection.meta.id, collection.meta.name, collection.meta.tableName, 
     collection.schema.itemsCount, collection.schema.fields
```

**Fields:**
```
OLD: field.id, field.name, field.label, field.type, field.required, ...
NEW: field.meta.id, field.meta.name, field.meta.label,
     field.type, field.schema.dbType, ...
```

### Files to update:

1. **`src/components/layout/MenuSidebar.tsx`**
   - `collection.name` → `collection.meta.name` (line 23-26)
   - `collectionLinks.map(c => c.name)` → `c.meta.name`

2. **`src/components/collections/DataModelList.tsx`**
   - `collection.id` → `collection.meta.id`
   - `collection.name` → `collection.meta.name`

3. **`src/components/collections/CreateCollectionForm.tsx`**
   - Submit payload: was `{ name, singleton, primaryKey, ... }`
   - New: `{ collection: name, meta: { primaryKey, pkType }, schema: { status, sort, ... } }`

4. **`src/app/admin/(dashboard)/content/[collection]/page.tsx`**
   - `collection.name` → `collection.meta.name`
   - `collection.id` → `collection.meta.id`
   - `fields` → fields are now `FieldResponse[]` with nested `field.meta.*`
   - `f.name` → `f.field` (or `f.meta.name`)
   - `f.isSystem` → `f.meta.isSystem`
   - `f.sortOrder` → `f.meta.sortOrder`
   - `f.hidden` → `f.meta.hidden`
   - `f.label` → `f.meta.label`
   - `f.type` stays at root, `f.schema.*` for DB properties

5. **`src/app/admin/(dashboard)/settings/data-model/[collection]/page.tsx`**
   - All field property accesses: `field.id` → `field.meta.id`, `field.name` → `field.meta.name`, etc.
   - `field.label` → `field.meta.label`
   - `field.hidden` → `field.meta.hidden`
   - `field.type` stays at root
   - `field.width` → `field.meta.width`
   - `field.sortOrder` → `field.meta.sortOrder`

6. **`src/features/fields/components/FieldTypeDrawer/index.tsx`**
   - `editingField` type changes to `FieldResponse | null`
   - `editingField.name` → `editingField.meta.name`
   - `editingField.id` → `editingField.meta.id`

7. **`src/features/fields/hooks/useAdvancedFieldForm.ts`**
   - `editingField` type changes to `FieldResponse | null`
   - All property accesses: `f?.type` → stays at root, `f?.interface` → `f?.meta.interface`
   - `f?.special` → `f?.meta.special`
   - `f?.options` → `f?.meta.options`

8. **`src/features/items/components/ItemForm/useItemForm.ts`**
   - `field.interface` → `field.meta.interface`
   - `field.name` → `field.meta.name`
   - `field.defaultValue` → `field.schema.defaultValue`
   - `field.type` stays at root
   - `field.isSystem` → `field.meta.isSystem`
   - `field.sortOrder` → `field.meta.sortOrder`

9. **`src/features/items/components/ItemForm/index.tsx`**
   - `field.interface` → `field.meta.interface`
   - `field.name` → `field.meta.name`
   - `field.id` → `field.meta.id`

10. **`src/stores/appStore.ts`**
    - `fields: Field[]` → `fields: FieldResponse[]`
    - `collections: Collection[]` → `collections: CollectionResponse[]`
    - `relations: RelationMeta[]` → `relations: RelationResponse[]`

11. **`src/hooks/useAppPreloader.ts`**
    - Types update automatically from store changes

12. **`src/features/fields/components/FieldTypeDrawer/SimpleMode.tsx`**
    - Any field type references stay the same (field names come from constants)

13. **Any other components referencing `Collection`, `Field`, `RelationMeta` types**

---

## PHASE 9 — Integration Testing with Curl

### Test Script (`test-refactor.sh`)

```bash
#!/bin/bash
BASE="http://localhost:5000/api/v1"

# 1. Login
TOKEN=$(curl -s -c cookies.txt -b cookies.txt -X POST "$BASE/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@dataforge.com","password":"Admin123!"}' | jq -r '.data.accessToken')

# 2. Create collection with new payload shape
echo "=== Create Collection ==="
curl -s -b cookies.txt -X POST "$BASE/collections" \
  -H "Content-Type: application/json" \
  -d '{
    "collection": "test_refactor",
    "meta": { "primaryKey": "id", "pkType": "uuid" },
    "schema": { "status": true, "dateCreated": true }
  }' | jq .

# 3. List collections — verify new shape
echo "=== List Collections ==="
curl -s -b cookies.txt "$BASE/collections" | jq '.data[0]'

# 4. Get single collection
echo "=== Get Single Collection ==="
COL_ID=$(curl -s -b cookies.txt "$BASE/collections" | jq -r '.data[0].meta.id')
curl -s -b cookies.txt "$BASE/collections/$COL_ID" | jq '.data'

# 5. Create field with new response shape
echo "=== Create Field ==="
FIELD_RESP=$(curl -s -b cookies.txt -X POST "$BASE/collections/$COL_ID/fields" \
  -H "Content-Type: application/json" \
  -d '{
    "field": "title",
    "type": "STRING",
    "meta": { "interface": "input", "width": "full", "required": true, "searchable": true },
    "schema": { "maxLength": 255 }
  }')
echo "$FIELD_RESP" | jq .

# 6. List fields
echo "=== List Fields ==="
curl -s -b cookies.txt "$BASE/collections/$COL_ID/fields" | jq '.data[0]'

# 7. Get relations (verify new shape)
echo "=== List Relations ==="
curl -s -b cookies.txt "$BASE/relations" | jq '.data[0]'

# 8. Create an item to verify items still work
echo "=== Create Item ==="
curl -s -b cookies.txt -X POST "$BASE/items/test_refactor" \
  -H "Content-Type: application/json" \
  -d '{"title": "Hello World"}' | jq .
```

Run after each phase to verify nothing is broken.

---

## PHASE 10 — Frontend Run & Verify

1. After frontend changes, run `npm run dev`
2. Navigate through all pages:
   - Login
   - Content list (verify collection name, fields, items render correctly)
   - Item create/edit form (verify field rendering works)
   - Settings Data Model (verify collection list, field editor)
   - Files (verify it still works — relations not consumed here)
3. Fix any TypeScript errors and runtime bugs

---

## Summary of Changed Files

### Backend (C#)
| File | Action |
|------|--------|
| `Collections/DTOs/CollectionListDto.cs` | DELETE |
| `Collections/DTOs/CollectionResponseDto.cs` | REWRITE |
| `Collections/DTOs/CreateCollectionDto.cs` | REWRITE |
| `Collections/DTOs/CollectionSchemaDto.cs` | NEW |
| `Collections/DTOs/CollectionMetaDto.cs` | NEW |
| `Collections/CollectionService.cs` | UPDATE |
| `Collections/CollectionController.cs` | UPDATE |
| `Fields/DTOs/FieldMetaDto.cs` | RENAME → FieldMetaPayloadDto |
| `Fields/DTOs/FieldSchemaDto.cs` | RENAME → FieldSchemaPayloadDto |
| `Fields/DTOs/FieldMetaResponseDto.cs` | NEW |
| `Fields/DTOs/FieldSchemaResponseDto.cs` | NEW |
| `Fields/DTOs/FieldResponseDto.cs` | NEW |
| `Fields/DTOs/CreateFieldDto.cs` | UPDATE (import rename) |
| `Fields/DTOs/UpdateFieldDto.cs` | UPDATE (import rename) |
| `Fields/FieldsService.cs` | UPDATE |
| `Fields/FieldsController.cs` | UPDATE |
| `Relations/DTOs/RelationMetaDto.cs` | RENAME → RelationMetaResponseDto |
| `Relations/DTOs/RelationSchemaDto.cs` | NEW |
| `Relations/DTOs/RelationResponseDto.cs` | NEW |
| `Relations/RelationsService.cs` | UPDATE |
| `Relations/RelationsController.cs` | UPDATE |

### Frontend (TypeScript)
| File | Action |
|------|--------|
| `src/types/api.ts` | UPDATE |
| `src/lib/api/collections.ts` | UPDATE |
| `src/lib/api/fields.ts` | UPDATE |
| `src/lib/api/relations.ts` | UPDATE |
| `src/lib/query/hooks/collections.ts` | UPDATE |
| `src/lib/query/hooks/fields.ts` | UPDATE |
| `src/components/layout/MenuSidebar.tsx` | UPDATE |
| `src/components/collections/DataModelList.tsx` | UPDATE |
| `src/components/collections/CreateCollectionForm.tsx` | UPDATE |
| `src/app/admin/(dashboard)/content/[collection]/page.tsx` | UPDATE |
| `src/app/admin/(dashboard)/settings/data-model/[collection]/page.tsx` | UPDATE |
| `src/features/fields/components/FieldTypeDrawer/index.tsx` | UPDATE |
| `src/features/fields/hooks/useAdvancedFieldForm.ts` | UPDATE |
| `src/features/items/components/ItemForm/useItemForm.ts` | UPDATE |
| `src/features/items/components/ItemForm/index.tsx` | UPDATE |
| `src/stores/appStore.ts` | UPDATE |
| `src/hooks/useAppPreloader.ts` | UPDATE |
