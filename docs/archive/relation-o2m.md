# O2M Relation — Implementation Plan

> ✅ **COMPLETED 2026-12-10** (verified)
>
> **Status:** DONE · **Area:** backend + frontend · **Created:** 2026-05
>
> Originally implemented in `backend/Fields/FieldsService.cs`; verified against the modular
> monolith and covered by the integration suite.

**Estimated time:** 4-6 hours
**Depends on:** existing FieldsService, ItemsService (already implemented M2O/M2M/file/files)

---

## Part 1: Backend — FieldsService.CreateAsync (O2M branch)

### 1.1 FK Column Creation
Currently creates FK column on related table. Add check: if FK field already exists in DB (via information_schema), skip DDL and show warning. If not, create it.

### 1.2 Auto-create FieldMeta on Child Collection
After FK column is created, create a `FieldMeta` on the **child** collection:
```json
{
  "name": "posts_id",
  "label": "Post",
  "type": derived from parent PK type (INTEGER/UUID/VARCHAR),
  "special": "m2o",
  "interface": null,
  "hidden": true,
  "isSystem": false,
  "required": false
}
```
If the FK field already existed as a FieldMeta (user created it manually), don't overwrite — keep its existing `hidden` value.

### 1.3 Store O2M Options
Store layout, displayTemplate, enableCreate, enableSelect on the O2M field's `Options` JSON:
```json
{
  "layout": "list",
  "displayTemplate": "id",
  "enableCreate": true,
  "enableSelect": true
}
```

### 1.4 RelationMeta
Already implemented correctly — no changes needed.

---

## Part 2: Backend — FieldsService.DeleteAsync (O2M branch)

Currently drops FK column from child table and removes RelationMeta. Add: also delete the auto-created child FieldMeta (only if it was auto-created, not manually created).

---

## Part 3: Backend — ItemsService.ResolveRelations (O2M)

Already implemented correctly:
- Depth 0: returns array of child IDs
- Depth 1+: returns full child objects

No changes needed.

---

## Part 4: Backend — ItemsService.ValidateAndSanitizeBody

O2M is skipped (no column on parent table). M2O passes through (FK stored directly). Both correct — no changes needed.

---

## Part 5: Frontend — Field Creation (FieldTypeDrawer)

### 5.1 Add O2M Interface Option
Add "o2m" to the interface dropdown options in the field type drawer. When o2m is selected, show:

**Relationship tab:**
- Current collection (read-only, auto-detected)
- Related collection (select dropdown — fetches from collections API)
- FK field selector (dropdown of existing fields on related collection + "create new" option)
- If "create new" → auto-generate FK name as `{parentCollection}_id` and show warning
- On deselect behavior: nullify / cascade
- On delete behavior: nullify / set default / cascade / prevent

**Layout tab (for O2M):**
- Layout: list / table (select)
- Display template (select from related collection's fields)
- Enable create items (checkbox)
- Enable select items (checkbox)

### 5.2 Build Payload
When saving the O2M field, build the payload:
```json
{
  "field": "comments",
  "type": "ALIAS",
  "meta": { "interface": "o2m" },
  "relation": {
    "type": "o2m",
    "relatedCollection": "comments",
    "foreignKey": "post_id"
  },
  "schema": {
    "options": {
      "layout": "list",
      "displayTemplate": "id",
      "enableCreate": true,
      "enableSelect": true
    }
  }
}
```

---

## Part 6: Frontend — Item Form Rendering

### 6.1 O2M Renderer (parent side — posts)
Add `case "o2m"` in `renderField`:
- Fetch items from child collection filtered by `?search={parentId}` (or use `?fields=`  depth 1 resolution)
- Show as list or table based on `field.options.layout`
- Display template configures which field to show as label
- "Create" button → opens drawer/inline form for new child item (auto-sets FK)
- "Select" button → opens drawer with child items table for multi-select
- Show child count badge

### 6.2 M2O Renderer (child side — comments)
Add `case "m2o"` in `renderField`:
- Render as select button that opens a drawer
- Drawer shows parent collection items table
- On select → sets the FK value
- Show display template label (not raw ID)

---

## Part 7: Frontend — API Client

### 7.1 Add `useItemsForRelation` hook
A reusable hook that fetches items from any collection:
```typescript
export function useItemsForRelation(collectionName: string, params?: {...}) {
  return useQuery({ queryKey: ["items", collectionName, params], ... });
}
```

---

## Implementation Order

1. Backend: O2M field creation (auto-create child FieldMeta, store options)
2. Test with curl: create O2M field, verify FK column + FieldMeta + RelationMeta
3. Backend: update O2M delete to clean up child FieldMeta
4. Frontend: add O2M interface to FieldTypeDrawer
5. Frontend: add O2M renderer in item form
6. Frontend: add M2O renderer in item form
7. End-to-end test: create post with comments via API + form

---

## Can I implement this?

**Yes.** All the pieces already exist:
- `AddForeignKeyColumnAsync` — already creates FK columns
- `RelationMeta` — already has the correct schema for O2M (with `OneField` set)
- `ResolveO2MIds` / `ResolveO2MObjects` — already resolve children
- `ValidateAndSanitizeBody` — already skips O2M, passes M2O
- Frontend `renderField` — already has the dispatch pattern
- `FileLibraryDrawer` — can be reused as a generic item picker drawer

## Verification (2026-12-10)

| Plan item | Current code |
|---|---|
| 1.1 FK column on the child table | `FieldsService.CreateAsync` o2m branch → `AddForeignKeyColumnAsync(related.TableName, fkField, collection.TableName, "id", …, collection.PkType, onDelete)`; default `fkField = "{parent}_id"` |
| "skip DDL if FK field already exists" | `AddForeignKeyColumnAsync` uses `ADD COLUMN IF NOT EXISTS`, and the child `FieldMeta` is only created when missing (`existingChildField == null`) |
| 1.2 hidden child `m2o` FieldMeta | created with `Special = "m2o"`, `Hidden = true`, `Interface = "select-dropdown-m2o"`, type derived from the parent PK |
| 1.3 O2M options JSON | `displayTemplate: "{{id}}"`, `enableCreate: true`, `enableSelect: true` via `TryAdd` (user options win) |
| 1.4 RelationMeta | `ManyCollection/ManyField` = child + FK, `OneCollection/OneField` = parent + alias, `OnDelete`, `OnDeselect` |
| 2 DeleteAsyncO2M | drops the child FK column, removes the relation and the **hidden** child m2o field |
| 3 ResolveRelations | depth 0 → child ids, depth ≥1 → child objects (integration test asserts `?fields=*.*`) |
| 4 ValidateAndSanitizeBody | o2m skipped (no parent column) |
| 5 FieldTypeDrawer | `o2m` preset + `RelationshipTab` (related collection, FK, onDelete/onDeselect) |
| 6 Item form | `O2MField` (child side renders the hidden m2o as `M2OField`) |
| 7 API client | relation hooks in `src/lib/query/hooks/relations.ts` |

Live-verified by `CollectionLifecycleTests` (child FK + hidden m2o created, parent delete removes both).
