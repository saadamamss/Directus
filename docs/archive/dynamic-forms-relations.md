# Task: Dynamic Forms — Files & Relation Fields Rendering

> ✅ **COMPLETED 2026-12-10** (verified) · **Area:** frontend · **Created:** 2026-05-23

**Date:** 2026-05-23 (tomorrow)
**Priority:** High
**Estimated time:** 4-6 hours

## Objective

Implement dynamic form rendering in the item detail page for:

1. **File fields** (`file`, `image`, `files`, `images`) — with upload, preview, M2M selection
2. **Relation fields** (M2O, O2M, M2M) — with select/dropdown UI for related items
3. **Other special field types** — as needed for `status`, `ordering`, etc.

The frontend should render each field based on its `FieldMeta.Special` type, using the existing Radix UI / Tailwind v4 component patterns.

---

## Current State

- Item detail page at `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx`
- Fields are already fetched from `GET /api/items/{collection}/{id}` (returns `{ data: { fields: [...], item: {...} } }`)
- Fields are iterated and rendered with a basic label
- File uploads are already implemented:
  - `handleFileUpload` / `handleDeleteFile` via `useUploadFile` and `useDeleteFile` mutations
  - File `url` is computed server-side via `EnrichFileMetaWithUrl`
- Images/files M2M relationships already resolvable via `?fields=images.*`
- Existing patterns: `SelectTrigger`, `SelectContent`, `SelectItem`, dialogs, toasts

## What Needs to Be Done

### 1. File/Multiple Files Field (`file`, `image`, `files`, `images`)

**File field `Special = "file"`:**

- Show single file upload with:
  - Current file preview (image thumbnail + filename + link to download)
  - Upload button (replace file)
  - Delete button (clear field — sets FK to null)
- Store: FK column in same table (`file_id` → col_posts.file_id)

**Image field `Special = "image"`:**

- Same as "file" but with larger image preview
- Could reuse same component with a `variant` prop

**Multiple files `Special = "files"` / Multiple images `Special = "images"`:**

This is the M2M case (junction table). The M2M is already resolvable with `?fields=images.*`.

- Show list of current files with:
  - Thumbnails + filenames
  - Remove button per file
- "Add files" button that opens a file picker dialog
  - Dialog shows list of all files from `file_metas` collection (paginated, searchable)
  - Multi-select with checkboxes
  - Confirm adds selected files (creates junction rows via API)
- Store: junction table rows (need create/delete junction endpoints)

**Implementation approach:**

```
frontend/src/app/admin/(dashboard)/content/[collection]/[id]/
├── components/
│   ├── FileField.tsx          (single file upload)
│   ├── ImageField.tsx         (single image upload, variant of FileField)
│   ├── FilesField.tsx         (M2M files selector)
│   └── ImagesField.tsx        (M2M images selector, variant of FilesField)
```

### 2. Relation Fields (M2O, O2M, M2M)

**M2O `Special = "m2o"`:**

- Render as `<Select>` (Radix UI) dropdown
- Fetch related items from `GET /api/items/{relatedCollection}`
- Show a searchable combobox for large collections
- Selected value = FK stored in the current row
- Store: `PATCH .../items/{collection}/{id}` with FK field value

**O2M `Special = "o2m"`:**

- Render as a related-items table/list with:
  - Count badge showing number of related items
  - Expandable section showing related items (fetched inline)
  - "Add new" button → create new related item, auto-link FK
- Store: FK on related table (no change to current row)

**M2M `Special = "m2m"`:**

- Identical UX to "files"/"images" above
- List of related items with "remove" and "add" dialog
- Add dialog shows searchable list of all items in junction collection
- Store: junction table rows create/delete

**Implementation approach:**

```
frontend/src/app/admin/(dashboard)/content/[collection]/[id]/
├── components/
│   ├── M2OField.tsx       (Dropdown select for M2O relations)
│   ├── O2MField.tsx       (Expandable related items list for O2M)
│   └── M2MField.tsx       (Multi-select dialog for M2M relations)
```

### 3. Status Field

**`Special = "status"`:**

- Render as `<Select>` with predefined statuses: `draft`, `published`, `archived`
- Color-coded badges for each status
- Store: `PATCH .../items/{collection}/{id}` with status value

```
frontend/src/app/admin/(dashboard)/content/[collection]/[id]/
├── components/
│   └── StatusField.tsx
```

### 4. Dynamic Field Renderer

- Map `FieldMeta.Special` → component:
  - `"file"` → `FileField`
  - `"image"` → `ImageField`
  - `"files"` → `FilesField`
  - `"images"` → `ImagesField`
  - `"m2o"` → `M2OField`
  - `"o2m"` → `O2MField`
  - `"m2m"` → `M2MField`
  - `"status"` → `StatusField`
  - `null` / others → default text input (`input[type=text]` or textarea depending on `FieldMeta.Type`)

- Fallback: if field type is `text`/`longtext` → textarea; `boolean` → switch/checkbox; `date`/`datetime` → date picker; `integer`/`decimal` → number input; `json` → textarea with monospace font

### 5. API Endpoints Needed

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/items/{collection}/{id}/junction/{junctionField}` | Add junction row (M2M attach) |
| `DELETE` | `/api/items/{collection}/{id}/junction/{junctionField}/{relatedId}` | Remove junction row (M2M detach) |
| `GET` | `/api/files/upload` | Already exists (upload file) |
| `DELETE` | `/api/files/{id}` | Already exists (delete file) |

## Recommended Order

1. Build `StatusField` — simplest, establishes pattern
2. Build `M2OField` — dropdown select for text-based M2O
3. Build `FileField`/`ImageField` — single file upload with existing API
4. Build `FilesField`/`ImagesField` — M2M file selection (needs junction endpoints)
5. Build `M2MField` — general M2M (same pattern as files)
6. Build `O2MField` — related items list
7. Wire up dynamic renderer
8. Test each field type with `col_posts` collection

## Files to Modify/Create

**New:**
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/components/FieldRenderer.tsx`
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/components/StatusField.tsx`
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/components/FileField.tsx`
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/components/FilesField.tsx`
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/components/M2OField.tsx`
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/components/M2MField.tsx`
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/components/O2MField.tsx`
- `backend/Items/ItemsController.cs` — junction attach/detach endpoints (inline or new controller)

**Modified:**
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx` — integrate FieldRenderer

## Notes

- All mutations should use TanStack Query mutations with invalidation
- Use existing `apiClient` from `frontend/src/lib/api-client.ts`
- Toast messages on success/error
- Loading states (skeleton) while data fetches
- Responsive layout within existing admin sidebar layout
- Always read the file first before editing

## Verification (2026-12-10)

All field renderers and the dynamic dispatch exist under
`frontend/src/features/items/components/ItemForm/`:

| Plan | Current code |
|---|---|
| File / image | `fields/ImageField.tsx` (upload, preview, replace, remove) |
| Multiple files | `fields/FilesField.tsx` rendered by `ItemForm/index.tsx` |
| M2O | `fields/M2OField.tsx` (searchable select, display value) |
| O2M | `fields/O2MField.tsx` (related items + link) |
| M2M | `fields/M2MField.tsx` (attach/detach list) |
| Dynamic renderer | `ItemFormField.tsx` — dispatches by `meta.interface`, then falls back to `type` |
| Status | handled as a `dropdown` interface (`DropdownField` + `meta.options.choices`), not a dedicated component — accepted equivalent |
| Junction attach/detach endpoints | not needed: the form submits the full id array and `ItemsService.SaveM2mRelations`/`SaveO2mRelations` reconcile junction rows on create/update |

Live-confirmed: posts m2o `author` and m2m `categories` render and save (filters e2e + API depth
reads). No parity gaps left.
