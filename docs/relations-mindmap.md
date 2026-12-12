# Relations System — Frontend Architecture Map

> **Scope:** DataForge frontend (`src/Web/DataForge.Web/src/`). Covers all layers from API types through state, admin field configuration, item data entry, and display rendering.

---

## 1. Core Data Types

### 1.1 Backend Response Shapes

**`RelationResponse`** — the raw shape from `GET /relations` (stored in the Zustand store):

```typescript
// src/Web/DataForge.Web/src/lib/api/relations.ts
interface RelationMeta {
  id: number;
  manyCollection: string;       // FK side (table that holds the foreign key)
  manyField: string;            // FK column name
  oneCollection: string;        // Referenced side (PK table)
  oneField: string | null;       // Virtual O2M field name on the one side
  oneDeselectAction: string | null;
  junctionField: string | null;  // For M2M
}

interface RelationSchema {
  constraintName: string | null;
  table: string | null;          // manyCollection's table
  column: string | null;         // manyField
  foreignKeySchema: string | null;
  foreignKeyTable: string | null;
  foreignKeyColumn: string | null;
  onUpdate: string | null;       // pg trigger action
  onDelete: string | null;       // pg trigger action
  junctionCollection: string | null;
  junctionField: string | null;
  relatedJunctionField: string | null;
}

interface RelationResponse {
  collection: string;            // = meta.manyCollection
  field: string;                 // = meta.manyField
  relatedCollection: string;     // = meta.oneCollection
  meta: RelationMeta;
  schema: RelationSchema;
}
```

**`RelationDto`** — the shape sent to `POST/PATCH /fields` for create/update:

```typescript
// src/Web/DataForge.Web/src/lib/api/fields.ts
interface RelationDto {
  type: string;                   // "m2o" | "o2m" | "m2m"
  relatedCollection: string;
  foreignKey?: string;            // M2O/O2M: FK column name
  junctionCollection?: string;    // M2M: junction table name
  junctionField?: string;         // M2M: FK in junction pointing to this
  relatedJunctionField?: string;  // M2M: FK in junction pointing to related
  onDeselect?: string;            // O2M: "nullify" | "delete"
  onDelete?: string;              // M2O/O2M: "set-null" | "cascade" | "restrict" | "no-action"
}
```

### 1.2 Field Metadata (Relation Context)

```typescript
// src/Web/DataForge.Web/src/lib/api/fields.ts — FieldMeta
interface FieldMeta {
  special: string | null;         // "m2o" | "o2m" | "m2m" | "files" | null
  interface: string | null;       // "select-dropdown-m2o" | "list-o2m" | "table-o2m" | ...
  options: Record<string, unknown> | null;
  // M2O options:      displayTemplate, enableCreate, enableSelect
  // O2M options:      displayTemplate, enableCreate, enableSelect
  // NOTE: relatedCollection is NEVER in options — it lives in the relation DTO
}
```

**Key invariant:** `special` determines relation semantics. `interface` determines the UI component used.

---

## 2. Relation Types — Classification Matrix

| Type | `special` | `interface` (stored) | `type` (raw DB) | Has DB Column | FK Location |
|------|-----------|----------------------|------------------|---------------|-------------|
| **M2O** | `"m2o"` | `"select-dropdown-m2o"` | BIGINT / UUID / STRING (matches related PK) | Yes (`{field}_id` or custom) | This collection |
| **O2M** | `"o2m"` | `"list-o2m"` / `"table-o2m"` | ALIAS | No (virtual) | Related collection |
| **M2M** | `"m2m"` | `"list-m2m"` / `"table-m2m"` | ALIAS | No (virtual) | Junction table |
| **Files** | `"files"` | `"files"` | ALIAS | No (virtual) | Junction `{col}_files` |

### Key Principle: Relation First, Interface Second

1. The user configures the **relation** first (Relationship tab) — this determines `special`, `type`, and the `relation` DTO
2. The **Interface tab** then shows only the widgets compatible with that relation type:
   - M2O → `select-dropdown-m2o` (fixed, no layout choice)
   - O2M → `list-o2m` / `table-o2m` (driven by Layout select)
   - M2M → `list-m2m` / `table-m2m` (driven by Layout select)
3. `meta.interface` stores the **widget name** (not the relation type)
4. `meta.special` stores the **relation type** (mechanical — never changes)
5. `relatedCollection` lives in the **`relation` DTO only** — never in `meta.options`
6. `meta.options` only holds widget-level config: `displayTemplate`, `enableCreate`, `enableSelect`

### Runtime Lookup: From Store, Not Options

Both `M2OField` and `O2MField` (and their inline page.tsx counterparts) now look up related collection from the relations store instead of `meta.options`:

```typescript
// M2O — field is the FK side (manyCollection + manyField match)
const relatedCollection = relations.find(
  r => r.collection === field.collection && r.field === field.field
)?.relatedCollection || "";

// O2M — field is the virtual one side (oneCollection + oneField match)
const rel = relations.find(
  r => r.meta.oneCollection === tableName && r.meta.oneField === field.field
);
const childCollection = rel?.collection || "";
```

### Legacy Interface Name Mapping (Backward Compatible)

| Legacy | Stored Now | Read Back As |
|--------|-----------|--------------|
| `"select-dropdown-m2o"` | `"select-dropdown-m2o"` | Same (no change) |
| `"list-o2m"` | `"list-o2m"` | Same (no change) |
| `"table-o2m"` | `"table-o2m"` | Same (no change) |
| `"list-m2m"` | `"list-m2m"` | Same (no change) |
| `"table-m2m"` | `"table-m2m"` | Same (no change) |

The old short names (`"m2o"`, `"o2m"`, `"m2m"`) are still accepted in `ItemFormField` and `page.tsx` dispatch switches for backward compatibility, but new fields always store the full widget name.

---

## 3. Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        DATA LAYER                                │
│                                                                   │
│  Relations API ──► Zustand Store (useAppStore)                    │
│  Fields API    ──► Zustand Store (useAppStore)                    │
│  Collections   ──► Zustand Store (useAppStore)                    │
│  (All preloaded at app startup via useAppPreloader)               │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│                    ADMIN: FIELD CONFIGURATION                     │
│                                                                   │
│  useAdvancedFieldForm (hook)                                      │
│    ├─ Manages: rawType, fieldKey, label, meta, relation,         │
│    │            o2mOptions, m2oOptions                            │
│    ├─ findRelation(): RelationResponse[] → RelationDto (on edit) │
│    └─ buildPayload(): CreateFieldPayload with optional RelationDto│
│                                                                   │
│  AdvancedMode (drawer wrapper)                                    │
│    ├─ SchemaTab      (type selector, disabled if relation set)    │
│    ├─ FieldTab       (name, label, defaults)                     │
│    ├─ InterfaceTab   (interface picker + options)                │
│    │   ├─ O2mInterfaceForm  ── layout + displayTemplate tree     │
│    │   ├─ M2oInterfaceForm  ── displayTemplate tree + toggles    │
│    │   └─ M2m interface     ── inline layout/toggle controls     │
│    └─ RelationshipTab (FK, junction, trigger configuration)      │
│        ├─ M2O form    ── relatedCollection, foreignKey,          │
│        │                 onDelete, Corresponding Field           │
│        ├─ O2M form    ── relatedCollection, FK (in related),     │
│        │                 onDeselect, onDelete                     │
│        └─ M2M form    ── 3-column grid (junction),               │
│                         triggers, Corresponding Field            │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│                    CONTENT: ITEM DATA ENTRY                       │
│                                                                   │
│  ItemFormField (router)                                           │
│    ├─ O2M field    → O2MField (inline list with template)        │
│    ├─ M2O field    → M2OField (parent display + select/create)   │
│    ├─ Files        → FilesField (upload/file library)            │
│    └─ Others       → Input, Textarea, Toggle, Dropdown, etc.     │
│                                                                   │
│  Content [id] page (page.tsx)                                     │
│    ├─ O2MFieldRenderer (duplicates O2MField inline)              │
│    ├─ M2OFieldRenderer (duplicates M2OField inline)              │
│    └─ renderTemplate(template, item) → rendered string            │
└──────────────────────────────────────────────────────────────────┘
```

---

## 4. State Management

### Zustand Store (`useAppStore`)

```typescript
interface AppState {
  collections: CollectionResponse[];   // All collections
  fields: FieldResponse[];             // All fields across all collections
  relations: RelationResponse[];       // All relations
}
```

Preloaded once at app boot in `useAppPreloader` via three parallel fetch calls:
```typescript
fetchCollections().then(setCollections);
fetchAllFields().then(setFields);
fetchRelations().then(setRelations);
```

All three arrays are treated as immutable snapshots — they are fetched once and never updated during the session.

---

## 5. Display Template System

### Purpose

Allows admins to define how a related record is displayed as text (e.g. `{{title}}` or `{{author.name}}`) in O2M lists and M2O parent displays.

### Template Syntax

```
{{fieldName}}           → simple field
{{relation.fieldName}}  → nested (dot-path traversal)
```

Parsed by regex `/\{\{(.+?)\}\}/g` and rendered by `renderTemplate()`:

```typescript
function renderTemplate(template: string, item: Record<string, unknown>): string {
  return template.replace(/\{\{(.+?)\}\}/g, (_, key: string) => {
    const parts = key.trim().split(".");
    let value: unknown = item;
    for (const part of parts) {
      if (value && typeof value === "object") {
        value = (value as Record<string, unknown>)[part];
      } else return `{{${key}}}`;  // fallback: show unresolved
    }
    return value != null ? String(value) : `{{${key}}}`;
  });
}
```

There are two identical copies of this function (need dedup):
- `M2OField.tsx:7-19`
- `content/[collection]/[id]/page.tsx:134-150`

### Template Selection UI (Field Tree Picker)

Used by both **O2mInterfaceForm** and **M2oInterfaceForm** during field configuration.

**Architecture:**

```
useAppStore (collections, fields, relations)
       │
       ▼
getFieldBranch(schema, collectionName, parentKey, depth)
  ── Returns ONE level of FieldNode[]
  ── Marks m2o/o2m/m2m/files fields as hasChildren=true
  ── Does NOT recurse — lazy loading on expand
       │
       ▼
TreeNode (recursive component)
  ├─ useRef to cache loaded children
  ├─ loadChildren(node) → resolves relation → getFieldBranch(relatedCollection)
  ├─ Checkbox toggles field selection (Set<string> of dotted keys)
  └─ Max depth: 15 (guards cycles)
       │
       ▼
buildTemplate(selectedFields) → "{{field1}}{{field2.nested}}
```

**FieldNode shape:**

```typescript
interface FieldNode {
  key: string;          // dotted path: "posts_id.title"
  label: string;        // field.meta.label || field.field
  field: string;        // raw field name
  collection: string;   // owning collection name (for relation resolution)
  type: "field" | "relation";
  depth: number;
  hasChildren: boolean;
}
```

**Relation Resolution in `loadChildren`:**

```typescript
// Case 1 — node is the many side (M2O from current collection)
//   relations.find(r => r.collection === node.collection && r.field === node.field)
//   → related = r.relatedCollection (oneCollection)

// Case 2 — node is the one side (O2M from current collection)
//   relations.find(r => r.meta.oneCollection === node.collection && r.meta.oneField === node.field)
//   → related = r.collection (manyCollection)
```

---

## 6. Preset System (Quick Field Setup)

Defined in `useAdvancedFieldForm.ts:99-240`. When the user selects a preset:

| Preset | Creates | Auto-configures |
|--------|---------|-----------------|
| `standard` | Regular field | No relation |
| `single-file` | UUID field + `image` interface | No relation |
| `multiple-file` | ALIAS field + `files` interface | M2M to `file_metas` via `{col}_files` |
| `m2o` | Empty type → auto-derived from related PK | Sets `relation` DTO; interface becomes `"select-dropdown-m2o"` at save |
| `o2m` | ALIAS | Sets `relation` DTO; interface becomes `"list-o2m"` or `"table-o2m"` from Layout select |
| `m2m` | ALIAS | Sets `relation` DTO (junction); interface becomes `"list-m2m"` or `"table-m2m"` from Layout select |

---

## 7. Relation Action / Trigger Mapping

### On Delete (M2O, O2M, M2M — maps to PostgreSQL ON DELETE)

The **RelationshipTab** Select components use raw PostgreSQL trigger values directly. No frontend mapping — values pass through unchanged to the backend's `RelationDto.onDelete` / `RelationDto.onDeleteRelated`.

| Select Value | Display Label | Backend SQL Output | Used By |
|-------------|---------------|-------------------|---------|
| `"SET NULL"` | Nullify (Set NULL) | `ON DELETE SET NULL` | M2O, O2M, M2M |
| `"CASCADE"` | Cascade | `ON DELETE CASCADE` | M2O, O2M, M2M |
| `"RESTRICT"` | Restrict | `ON DELETE RESTRICT` | M2O, O2M, M2M |
| `"NO ACTION"` | No Action | `ON DELETE NO ACTION` | M2O, O2M, M2M |

The backend `DdlService` (`DdlService.cs:256`) normalises via `ToUpperInvariant()` switch:

```csharp
onDelete.ToUpperInvariant() switch {
    "CASCADE"     => "ON DELETE CASCADE",
    "RESTRICT"    => "ON DELETE RESTRICT",
    "NO ACTION"   => "ON DELETE NO ACTION",
    "SET NULL"    => "ON DELETE SET NULL",
    "SET DEFAULT" => "ON DELETE SET DEFAULT",
    _             => "ON DELETE SET NULL"   // fallback
}
```

**M2M onDelete routing:**
The M2M form has two junction FK constraints; each has its own trigger config:

| UI Label | DTO Field | Stored In |
|----------|-----------|-----------|
| On Delete of `this` | `onDelete` | RelationMeta for `junction → this` FK |
| On Delete of `related` | `onDeleteRelated` | RelationMeta for `junction → related` FK |

Note: The DDL for junction tables currently hardcodes `ON DELETE CASCADE` (safe default). The `RelationMeta.OnDelete` values record the user's intent for future use.

### On Deselect (O2M only — one-to-many side)

| UI Label | Select Value | `RelationDto.onDeselect` |
|----------|-------------|--------------------------|
| Nullify | `"nullify"` | `"nullify"` |
| Delete | `"delete"` | `"delete"` |

Mapping from `RelationMeta.oneDeselectAction`: `null` → `"nullify"`, any text → lowercase. On Deselect values are already DTO-native and need no conversion.

### On Deselect (O2M only — one-to-many side)

| UI Label | Select Value | `RelationDto.onDeselect` |
|----------|-------------|--------------------------|
| Nullify | `"nullify"` | `"nullify"` |
| Delete | `"delete"` | `"delete"` |

Mapping from `RelationMeta.oneDeselectAction`: `null` → `"nullify"`, any text → lowercase. On Deselect values are already DTO-native and need no conversion.

---

## 8. Corresponding Field (Reverse Relation Auto-Creation)

### Concept

When creating an M2O or M2M field, the user can optionally **auto-create a reverse field** on the related collection. This saves a manual step — the reverse field is created in the same API call.

| Forward Field | Reverse Field Created |
|--------------|----------------------|
| M2O (`comments.posts_id` → `posts`) | O2M on `posts` pointing back to `comments` |
| M2M (junction between `this` ↔ `related`) | O2M on `related` pointing back to `this` |

### UI Placement

The Corresponding Field section appears in the **RelationshipTab**, placed just above the trigger action dropdowns:

```
┌─ RelationshipTab ──────────────────────────────────────┐
│                                                         │
│  [Related Collection select]                            │
│  [Foreign Key input]                                    │
│                                                         │
│  ┌─ Corresponding Field ──────────────────────────┐     │
│  │                                                 │     │
│  │  ☐ Create corresponding field in {collection}   │     │
│  │                                                 │     │
│  │  Field Key ─────────────────────────────┐       │     │
│  │  │ {default_key_name}                  │       │     │
│  │  └─────────────────────────────────────┘       │     │
│  │  (text input enabled only when checkbox ON)    │     │
│  └─────────────────────────────────────────────────┘     │
│                                                         │
│  [Trigger actions: On Delete, On Deselect...]           │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Behavior

| State | Checkbox | Text Input |
|-------|----------|------------|
| Off (default) | Unchecked | Disabled, dimmed |
| On | Checked | Enabled, editable |

### Field Key Auto-Suggestion

When the checkbox is toggled ON, the text input auto-fills with a suggested field key:

| Forward Type | Suggested Reverse Key |
|-------------|---------------------|
| M2O | `{current_collection_name}` (e.g. `comments`) |
| M2M | `{current_collection_name}` (e.g. `tags`) |

The user can edit the key freely. Validation should warn on:
- Empty key when checkbox is on
- Key containing invalid characters (spaces, special chars)
- Key that matches an existing field in the related collection

### Payload

The `correspondingField` is a top-level property in `CreateFieldPayload`, sent alongside `relation` in a single API call:

```typescript
interface CreateFieldPayload {
  field: string;        // forward field key
  type: string;         // forward DB type
  meta: { interface, special, options };
  schema: { ... };
  relation: RelationDto;

  // Corresponding (reverse) field — handled by backend in the same request
  correspondingField?: {
    enabled: boolean;
    fieldKey: string;   // the reverse field key (e.g. "comments")
  };
}
```

When `correspondingField.enabled` is true, the backend (`FieldsService.CreateAsync`) creates an additional FieldMeta + updates the existing RelationMeta:

| Forward Type | Backend Action |
|-------------|----------------|
| **M2O** | Creates a virtual O2M (ALIAS) field on the **related** collection. Updates the forward M2O's `RelationMeta.OneField` to point to the new O2M field — making it findable as `oneCollection + oneField`. |
| **M2M** | Creates a virtual O2M (ALIAS) field on the **related** collection. Updates the first RelationMeta (`junction → related`) to set `OneField` so the reverse O2M is findable from the related collection's perspective. |

### State Management

In `useAdvancedFieldForm.ts`, a new state:

```typescript
const [correspondingField, setCorrespondingField] = useState<{
  enabled: boolean;
  fieldKey: string;
}>({ enabled: false, fieldKey: "" });
```

The field key is derived from the collection name: when `relatedCollection` changes and `enabled` is true, auto-suggest `{collectionName}` as the key.

The RelationshipTab passes `correspondingField` and `onCorrespondingFieldChange` to the M2O and M2M sub-forms.

---

## 9. Key File Index

| Path | Role |
|------|------|
| `src/lib/api/relations.ts` | RelationResponse types + API fetch |
| `src/lib/api/fields.ts` | FieldResponse, RelationDto, CreateFieldPayload, CRUD API |
| `src/types/api.ts` | CollectionResponse, Item, PaginatedResult |
| `src/stores/appStore.ts` | Zustand store (collections, fields, relations) |
| `src/hooks/useAppPreloader.ts` | Boot-time data loading |
| `src/features/fields/hooks/useAdvancedFieldForm.ts` | Central field form hook (relation state, presets, payload building) |
| `src/features/fields/components/FieldTypeDrawer/AdvancedMode.tsx` | Drawer orchestrator (tabs routing) |
| `src/features/fields/components/FieldTypeDrawer/tabs/InterfaceTab.tsx` | Interface picker + sub-form routing |
| `src/features/fields/components/FieldTypeDrawer/tabs/RelationshipTab.tsx` | Full FK/junction/trigger config |
| `src/features/fields/components/interfaces/O2mInterfaceForm.tsx` | O2M display template tree + layout selector |
| `src/features/fields/components/interfaces/M2oInterfaceForm.tsx` | M2O display template tree + toggle controls |
| `src/features/fields/components/interfaces/interfacesByType.ts` | Interface option registry by DB type |
| `src/shared/ui/tree-select.tsx` | Recursive lazy-loaded tree component |
| `src/features/items/components/ItemForm/fields/O2MField.tsx` | O2M child list renderer (data entry) |
| `src/features/items/components/ItemForm/fields/M2OField.tsx` | M2O parent display renderer (data entry) |
| `src/features/items/components/ItemForm/fields/FilesField.tsx` | File upload/m2m picker |
| `src/features/items/components/ItemForm/ItemFormField.tsx` | Field type router → renderer |
| `src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx` | Full item page (O2M/M2O inline renderers) |

---

## 10. Invariants & Design Rules

1. **Relations are read-only once created.** The admin UI allows creating relations but not editing their type. Field schema/type changes are blocked when a relation exists (`disabled` prop on SchemaTab).

2. **Relation field names are derived from the relationship.** M2O FK field name = snake_case of related collection + `_id` (e.g., `posts_id`). O2M virtual field name = snake_case of related collection (e.g., `comments`).

3. **The direction of traversal in the relation tree is bidirectional:**
   - M2O (many→one): traverse from FK side to referenced. `RelationResponse.collection = manyCollection`.
   - O2M (one→many): traverse from referenced side to FK side. `RelationResponse.meta.oneCollection + meta.oneField`.

4. **The `RelationDto` sent to the API is a subset of the full relation config.** The API reconstructs the `RelationResponse` internally. The frontend never receives a `RelationDto` back — only `RelationResponse` from the relations endpoint.

5. **Display template field keys use dotted paths** (e.g., `post_id.title`) that mirror the nesting of the field tree. These keys are used as-is in `renderTemplate()` with `String.split(".")` traversal.

6. **`relatedCollection` is NEVER in `meta.options`.** It lives exclusively in the `relation` DTO sent to the API. At render time, `M2OField`/`O2MField` look it up from the Zustand store's relations array using `field.collection` + `field.field`.

7. **No type safety for `meta.options`.** The `options` field is `Record<string, unknown> | null` throughout — widget config like `displayTemplate`, `enableCreate`, `enableSelect` are stored here with runtime type casting.

8. **`meta.interface` stores the widget name, not the relation type.** M2O → `"select-dropdown-m2o"`, O2M → `"list-o2m"`/`"table-o2m"`, M2M → `"list-m2m"`/`"table-m2m"`. The relation type is stored in `meta.special`.

9. **Legacy interface values (`"m2o"`, `"o2m"`, `"m2m"`) are still accepted** in `ItemFormField` and `page.tsx` dispatch switches for backward compatibility, but new fields always store the full widget name.

---

## 11. Extension Points

- **Adding a new relation type** (e.g., `"o2a"`): needs entries in `interfacesByType`, a new `<XxxInterfaceForm>` component, a `RelationshipTab` sub-form, a new `<XxxField>` data entry component, and routing in `ItemFormField`.

- **Adding a new display template UI**: the `TreeNode` component and `getFieldBranch`/`loadChildren` functions are shared — just add the new parent component that calls them.

- **Adding new trigger actions**: extend the dropdown options in `RelationshipTab` and the `DdlService` onDelete switch.

---

## 12. Backend Architecture ( .NET / C# )

### Payload DTOs (`src/Modules/DataModel/DataForge.DataModel/DTOs/CreateFieldDto.cs`)

```
CreateFieldDto
 ├── Field (string)            — sanitised → snake_case
 ├── Type (string)             — "STRING", "INTEGER", "UUID", "ALIAS", etc.
 ├── Meta (FieldMetaPayloadDto?)
 │    ├── Interface (string?)  — widget name (e.g. "select-dropdown-m2o")
 │    ├── Options (Dictionary?) — widget-level config
 │    └── Required/Hidden/Readonly/Searchable/Note
 ├── Schema (FieldSchemaPayloadDto?)
 │    ├── DataType (string?)   — raw DB type override
 │    ├── DefaultValue (string?)
 │    ├── MaxLength (int?)
 │    ├── IsNullable / IsUnique / IsIndexed
 ├── Relation (RelationDto?)
 │    ├── Type ("m2o"|"o2m"|"m2m")
 │    ├── RelatedCollection (collection name, resolved to table via CollectionMetas)
 │    ├── ForeignKey (string?)          — O2M: FK column in child table
 │    ├── OnDeselect (string?)          — O2M: "nullify" | "delete"
 │    ├── OnDelete (string?)            — M2O/O2M/M2M: raw PG trigger
 │    ├── JunctionCollection (string?)  — M2M
 │    ├── JunctionField (string?)       — M2M: FK to this collection
 │    ├── RelatedJunctionField (string?)— M2M: FK to related collection
 │    └── OnDeleteRelated (string?)     — M2M: on-delete for related-side FK
 └── CorrespondingField (CorrespondingFieldDto?)
      ├── Enabled (bool)
      └── FieldKey (string)
```

### `FieldsService.CreateAsync()` flow

```
1. Resolve collection by ID, sanitise field name
2. If NOT a relation/ALIAS/files field:
     → DdlService.AddColumnAsync (ALTER TABLE ... ADD COLUMN)
3. Determine `special` from (relation.type, interface):
     ("m2o", _)          → "m2o"
     ("o2m", _)          → "o2m"
     ("m2m", _)          → "m2m"
     (_, "image")        → "file"
     (_, "files")        → "files"
     (null, list-o2m)    → "o2m"  (fallback for edit)
4. Insert FieldMeta row
5. Per relation type:
   ┌─────────┬──────────────────────────────────────────────────┐
   │ M2O     │ DdlService.AddForeignKeyColumnAsync              │
   │         │   → ALTER TABLE ... ADD COLUMN ... REFERENCES    │
   │         │ Create RelationMeta (many=this, one=related)     │
   │         │ If CorrespondingField enabled:                   │
   │         │   Create ALIAS O2M FieldMeta in related          │
   │         │   Set RelationMeta.OneField = new O2M field      │
   ├─────────┼──────────────────────────────────────────────────┤
   │ O2M     │ DdlService.AddForeignKeyColumnAsync on related   │
   │         │   → ALTER TABLE related ... ADD COLUMN fk        │
   │         │ Create hidden M2O FieldMeta in related (if new)  │
   │         │ Create RelationMeta (many=related, one=this,     │
   │         │                  OneField=sanitizedName)         │
   │         │ Set O2M default options (displayTemplate, etc.)  │
   ├─────────┼──────────────────────────────────────────────────┤
   │ M2M     │ DdlService.CreateJunctionTableAsync              │
   │         │   → CREATE TABLE junction (FK1, FK2, both CASCADE)│
   │         │ Create RelationMeta 1 (junction→related)         │
   │         │ Create RelationMeta 2 (junction→this)            │
   │         │ If CorrespondingField enabled:                   │
   │         │   Create ALIAS O2M FieldMeta in related          │
   │         │   Set RelationMeta1.OneField = new O2M field     │
   │         │ Store junction info in field.Options JSON        │
   ├─────────┼──────────────────────────────────────────────────┤
   │ image   │ DdlService.AddForeignKeyColumnAsync → file_metas │
   │         │ Create RelationMeta (many=this, one=file_metas)  │
   └─────────┴──────────────────────────────────────────────────┘
6. SaveChangesAsync
```

### DdlService (raw SQL operations)

| Method | SQL |
|--------|-----|
| `AddColumnAsync` | `ALTER TABLE "t" ADD COLUMN "c" type [constraints]` |
| `AddForeignKeyColumnAsync` | `ALTER TABLE "t" ADD COLUMN "c" type REFERENCES "t2"("id") ON DELETE {action}` |
| `CreateJunctionTableAsync` | `CREATE TABLE "j" (id PK, "fk1" type REFERENCES "t1", "fk2" type REFERENCES "t2")` — both FKs default to `ON DELETE CASCADE` |
| `AlterColumnAsync` | `ALTER TABLE "t" ALTER COLUMN "c" [TYPE|DROP DEFAULT|SET DEFAULT|SET|DROP NOT NULL]` |
| `DropColumnAsync` | `ALTER TABLE "t" DROP COLUMN "c"` |
| `RenameColumnAsync` | `ALTER TABLE "t" RENAME COLUMN "c1" TO "c2"` |
| `GetColumnInfoAsync` | Queries `information_schema.columns` + `pg_indexes` |
| `GetForeignKeyInfoAsync` | Queries `information_schema.table_constraints` + `referential_constraints` |

### onDelete mapping (DdlService.cs:256)

```csharp
onDelete.ToUpperInvariant() switch {
    "CASCADE"     => "ON DELETE CASCADE",
    "RESTRICT"    => "ON DELETE RESTRICT",
    "NO ACTION"   => "ON DELETE NO ACTION",
    "SET NULL"    => "ON DELETE SET NULL",
    "SET DEFAULT" => "ON DELETE SET DEFAULT",
    _             => "ON DELETE SET NULL"
}
```

### Entities

| Table | Entity | Key Fields |
|-------|--------|------------|
| `field_metas` | `FieldMeta` | `CollectionId`, `Name`, `Type`, `Special`, `Interface`, `Options` |
| `collection_metas` | `CollectionMeta` | `Name`, `TableName`, `PkType`, `PrimaryKey` |
| `relation_metas` | `RelationMeta` | `ManyCollection`, `ManyField`, `OneCollection`, `OneField`, `OnDelete`, `OnDeselect` |

---

*Last updated: 2026-05-25 (v3) — Removed onDelete DTO mapping, added CorrespondingField backend handling, M2M onDeleteRelated, backend architecture section*
