# Frontend Refactoring Plan — DataForge

> ✅ **COMPLETED 2026-12-11** — all three remaining areas extracted, no behaviour change.
>
> **Status:** DONE · **Priority:** LOW · **Area:** frontend
>
> All planned extractions landed by 2026-12-11: items table, collections and files areas are in
> `src/features/`, along with the fields and item-form work. The "Verified state (2026-12-10)"
> section below is a **dated snapshot of an intermediate state** — the legacy paths it mentions no
> longer exist. Kept for history only; do not act on it.

## Current State (the rot)

| File | Lines | What's inside |
|------|-------|---------------|
| `FieldTypeDrawer.tsx` | 2037 | Drawer shell + simple mode + advanced mode (7 tabs) + 5 inline components + static data |
| `content/[collection]/[id]/page.tsx` | 992 | All field renderers (image, files, o2m, m2o) + file upload + form logic + page shell |
| `FilesPageContent.tsx` | 665 | Grid + folder nav + upload + move + delete |
| `CreateCollectionForm.tsx` | 304 | All tabs + form logic in one |

**Root problems:**
- No separation of concerns (pages do everything)
- Repeated patterns (field cards, checkboxes, selects rendered inline every time)
- Static data mixed with logic
- No modular field renderer system
- `document.getElementById()` used instead of React state

---

## Target Structure

```
src/
├── features/                           # ONE CONCERN PER DIRECTORY
│   ├── fields/
│   │   ├── components/
│   │   │   ├── FieldTypeDrawer/
│   │   │   │   ├── index.tsx           (drawer shell + mode toggle, ~80 lines)
│   │   │   │   ├── SimpleMode.tsx      (card grid + FieldForm, ~60 lines)
│   │   │   │   ├── AdvancedMode.tsx    (tab container, ~50 lines)
│   │   │   │   ├── constants.ts        (textAndNumberFields, selectionFields, simpleTypeToValue, ~30 lines)
│   │   │   │   └── tabs/
│   │   │   │       ├── SchemaTab.tsx       (~100 lines)
│   │   │   │       ├── FieldTab.tsx        (~80 lines)
│   │   │   │       ├── InterfaceTab.tsx    (~120 lines)
│   │   │   │       ├── RelationshipTab.tsx (~200 lines)
│   │   │   │       └── PlaceholderTab.tsx  (~30 lines)  // Display, Validation, Conditions
│   │   │   ├── interfaces/
│   │   │   │   ├── DropdownInterfaceForm.tsx   (~70 lines)
│   │   │   │   ├── ColorInterfaceForm.tsx      (~80 lines)
│   │   │   │   ├── O2mInterfaceForm.tsx        (~140 lines)
│   │   │   │   ├── InputInterfaceForm.tsx      (~50 lines)
│   │   │   │   └── interfacesByType.ts         (static data, ~120 lines)
│   │   │   ├── FieldForm.tsx          (~80 lines, cleanup only)
│   │   │   └── FieldTypeCard.tsx      (~50 lines, cleanup only)
│   │   └── hooks/
│   │       └── useAdvancedFieldForm.ts   (~100 lines)  // extracted from AdvancedFormContent
│   │
│   ├── items/
│   │   ├── components/
│   │   │   ├── ItemForm/
│   │   │   │   ├── index.tsx                (main form, handles save + init, ~80 lines)
│   │   │   │   ├── ItemFormField.tsx         (routes to correct renderer by field.type/interface, ~50 lines)
│   │   │   │   ├── fields/
│   │   │   │   │   ├── StringField.tsx       (~30 lines)
│   │   │   │   │   ├── TextField.tsx         (~30 lines)
│   │   │   │   │   ├── NumberField.tsx       (~30 lines)
│   │   │   │   │   ├── BooleanField.tsx      (~30 lines)
│   │   │   │   │   ├── DateField.tsx         (~30 lines)
│   │   │   │   │   ├── ImageField.tsx        (~100 lines)
│   │   │   │   │   ├── FilesField.tsx        (~120 lines)
│   │   │   │   │   ├── M2OField.tsx          (~60 lines)
│   │   │   │   │   └── O2MField.tsx          (~80 lines)
│   │   │   │   └── useItemForm.ts            (values state, fileInfos, init, ~120 lines)
│   │   │   └── ItemsTable/
│   │   │       ├── index.tsx                 (table shell, ~40 lines)
│   │   │       ├── TableHeader.tsx           (column headers, ~40 lines)
│   │   │       ├── TableRow.tsx              (single row, ~30 lines)
│   │   │       ├── TablePagination.tsx       (~40 lines)
│   │   │       └── useItemsTable.ts          (search, column visibility, ~80 lines)
│   │   └── hooks/
│   │       └── useFileUpload.ts              (~50 lines)
│   │
│   ├── collections/
│   │   ├── components/
│   │   │   ├── CreateCollectionForm/
│   │   │   │   ├── index.tsx             (~80 lines)
│   │   │   │   ├── GeneralTab.tsx        (~60 lines)
│   │   │   │   ├── OptionalFieldsTab.tsx (~80 lines)
│   │   │   │   └── useCreateCollection.ts (~50 lines)
│   │   │   └── DataModelList/
│   │   │       ├── index.tsx             (~100 lines)
│   │   │       └── CollectionRow.tsx     (~50 lines)
│   │   └── hooks/   (already exist)
│   │
│   └── files/
│       ├── components/
│       │   ├── FileGrid.tsx              (~100 lines)
│       │   ├── FileCard.tsx              (~50 lines)
│       │   ├── FolderTree/
│       │   │   ├── index.tsx             (~60 lines)
│       │   │   └── FolderTreeItem.tsx    (~50 lines)
│       │   ├── FileUploader.tsx          (~80 lines)
│       │   ├── MoveFilesDialog.tsx       (~80 lines)
│       │   └── FileLibraryDrawer/
│       │       ├── index.tsx             (~80 lines, cleanup only)
│       │       └── useFileLibrary.ts     (~60 lines)
│       └── hooks/   (already exist)
│
├── shared/                               # SHARED UTILITIES
│   ├── ui/   (already exist — button, input, select, drawer, etc.)
│   ├── constants/
│   │   └── fieldTypes.ts                 (NUMBER_TYPES, etc., ~10 lines)
│   ├── utils/
│   │   ├── format.ts                     (formatFileSize, etc., ~20 lines)
│   │   └── cn.ts   (already exist)
│   ├── api/       (already exist)
│   ├── query/     (already exist)
│   └── stores/    (already exist)
│
└── app/                                  # THIN PAGES (just compose features)
    └── admin/
        ├── login/page.tsx                (~30 lines, already thin)
        └── (dashboard)/
            ├── content/
            │   ├── page.tsx              (~20 lines, redirect)
            │   ├── [collection]/
            │   │   ├── page.tsx          (~30 lines, just ItemsTable)
            │   │   └── [id]/
            │   │       └── page.tsx      (~30 lines, just ItemForm)
            │   └── layout.tsx            (unchanged)
            ├── files/page.tsx            (~20 lines, just FilesPageContent)
            ├── profile/page.tsx          (~120 lines, cleanup)
            └── settings/data-model/
                ├── page.tsx              (~20 lines, just DataModelList)
                └── [collection]/
                    └── page.tsx          (~30 lines, just CollectionSettings)
```

---

## PHASE 1: Foundation (no visual changes, safe)

**Goal:** Create the new directory structure and extract shared utilities/constants without touching existing components.

### Step 1.1 — Create directories
```bash
mkdir -p src/features/fields/components/FieldTypeDrawer/tabs
mkdir -p src/features/fields/components/interfaces
mkdir -p src/features/items/components/ItemForm/fields
mkdir -p src/features/items/components/ItemsTable
mkdir -p src/features/collections/components/CreateCollectionForm
mkdir -p src/features/collections/components/DataModelList
mkdir -p src/features/files/components/FolderTree
mkdir -p src/features/files/components/FileLibraryDrawer
mkdir -p src/shared/constants
mkdir -p src/shared/utils
```

### Step 1.2 — Create shared constants
**File: `src/shared/constants/fieldTypes.ts`**
```ts
export const NUMBER_TYPES = new Set(["NUMBER", "BIGINT", "FLOAT", "DECIMAL"]);
```

### Step 1.3 — Create shared utilities
**File: `src/shared/utils/format.ts`**
- Extract `formatFileSize()` from item form page

---

## PHASE 2: Field Type Drawer Extraction (the worst file)

**Goal:** Split FieldTypeDrawer.tsx into proper files. The original stays until everything is verified.

### Step 2.1 — Extract static data
**File: `src/features/fields/components/interfaces/interfacesByType.ts`**
- Move `interfacesByType` constant (~130 lines)
- Keep all icon imports here

### Step 2.2 — Extract interface forms
**Files:**
- `src/features/fields/components/interfaces/DropdownInterfaceForm.tsx`
- `src/features/fields/components/interfaces/ColorInterfaceForm.tsx`
- `src/features/fields/components/interfaces/O2mInterfaceForm.tsx`
- `src/features/fields/components/interfaces/InputInterfaceForm.tsx`

### Step 2.3 — Extract drawer tabs
**Files:**
- `src/features/fields/components/FieldTypeDrawer/tabs/SchemaTab.tsx`
- `src/features/fields/components/FieldTypeDrawer/tabs/FieldTab.tsx`
- `src/features/fields/components/FieldTypeDrawer/tabs/InterfaceTab.tsx`
- `src/features/fields/components/FieldTypeDrawer/tabs/RelationshipTab.tsx`
- `src/features/fields/components/FieldTypeDrawer/tabs/PlaceholderTab.tsx`

### Step 2.4 — Extract Combobox + TreeNode
These are generic UI components. Move to `shared/ui/`:
- `src/shared/ui/combobox.tsx`
- `src/shared/ui/tree-select.tsx`

### Step 2.5 — Extract AdvancedFormContent hook
**File: `src/features/fields/hooks/useAdvancedFieldForm.ts`**
- Move all the state, effects, and `handleSave` logic
- Return values for the component to use

### Step 2.6 — Rewrite FieldTypeDrawer
**File: `src/features/fields/components/FieldTypeDrawer/SimpleMode.tsx`**
- Just the card grid + FieldForm section (~60 lines)

**File: `src/features/fields/components/FieldTypeDrawer/constants.ts`**
- `textAndNumberFields`, `selectionFields`, `simpleTypeToValue`, `simpleTypeToInterface`

**File: `src/features/fields/components/FieldTypeDrawer/AdvancedMode.tsx`**
- Tab sidebar + content area that renders the right tab (~50 lines)

**File: `src/features/fields/components/FieldTypeDrawer/index.tsx`**
- Drawer shell + mode toggle (~80 lines)
- Imports SimpleMode and AdvancedMode

### Step 2.7 — Verify
- Check that `useCreateField`, `useUpdateField` still imported correctly
- Verify all imports resolve
- Build project (`npm run build`)

---

## PHASE 3: Item Form Extraction

**Goal:** Split the 992-line page into proper files.

### Step 3.1 — Create individual field renderers
**Files in `src/features/items/components/ItemForm/fields/`:**
- `StringField.tsx` — `<input>` with maxLength, placeholder
- `TextField.tsx` — `<textarea>` with maxLength
- `NumberField.tsx` — `<input type="number">`
- `BooleanField.tsx` — `<Checkbox>` / toggle
- `DateField.tsx` — `<input type="date">`
- `ImageField.tsx` — file upload + preview + FileLibraryDrawer (from existing code)
- `FilesField.tsx` — multi-file upload + previews + library picker (from existing code)
- `M2OField.tsx` — select parent item (from existing code)
- `O2MField.tsx` — show child items (from existing code)

All accept same props interface:
```ts
interface FieldRendererProps {
  field: Field;
  value: unknown;
  onChange: (value: unknown) => void;
  collectionName: string;
}
```

### Step 3.2 — Create ItemFormField router
**File: `src/features/items/components/ItemForm/ItemFormField.tsx`**
- Switch on `field.interface`, `field.special`, `field.type`
- Render the right field component

### Step 3.3 — Create useItemForm hook
**File: `src/features/items/components/ItemForm/useItemForm.ts`**
- `values` state, `fileInfos`, `filesFieldData`
- `initValues()` for create/edit
- `handleFileUpload()` 
- `handleSave()` with create/update mutation

### Step 3.4 — Create ItemsTable components
**Files in `src/features/items/components/ItemsTable/`:**
- `index.tsx` — table shell with search bar, column visibility, actions
- `TableHeader.tsx` — sortable column headers
- `TableRow.tsx` — renders a row (simple fields + relation cells)
- `TablePagination.tsx` — page controls
- `useItemsTable.ts` — query params, search, sort state

### Step 3.5 — Create useFileUpload hook
**File: `src/features/items/hooks/useFileUpload.ts`**
- file input ref management
- upload handling
- progress/error state

### Step 3.6 — Rewrite the page
**File: `src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx`**
After refactor: ~30 lines (compose ItemForm, PageHeader, set cookies)

---

## PHASE 4: Files Page & Collections

### Step 4.1 — Files page extraction
**Files in `src/features/files/components/`:**
- `FileGrid.tsx` — grid of FileCard components (~100 lines)
- `FileCard.tsx` — image preview + info overlay (~50 lines)
- `FolderTree/FolderTreeItem.tsx` — recursive folder item (~50 lines)
- `FolderTree/index.tsx` — folder list with create/rename/delete (~60 lines)
- `FileUploader.tsx` — drag-and-drop / click upload (~80 lines)
- `MoveFilesDialog.tsx` — move modal with folder selector (~80 lines)
- `FileLibraryDrawer/` — cleanup into index + useFileLibrary hook

### Step 4.2 — Collection form extraction
**Files in `src/features/collections/components/CreateCollectionForm/`:**
- `index.tsx` — drawer shell + tab container (~80 lines)
- `GeneralTab.tsx` — name, singleton, pk settings (~60 lines)
- `OptionalFieldsTab.tsx` — status, sort, timestamps checkboxes (~80 lines)
- `useCreateCollection.ts` — form state + mutation logic (~50 lines)

### Step 4.3 — DataModelList extraction
**Files in `src/features/collections/components/DataModelList/`:**
- `index.tsx` — search bar + collection list (~100 lines)
- `CollectionRow.tsx` — one row with actions (~50 lines)

---

## PHASE 5: Cleanup & Verification

### Step 5.1 — Delete old files
After all phases are done and building correctly:
- Remove old `src/components/fields/` directory
- Remove old `src/components/collections/` if replaced
- Remove old `src/components/files/` if replaced
- Remove repeated inline code from profile page

### Step 5.2 — Check for dead imports
- `rg "from '@/components/fields/FieldTypeDrawer'"` — should point to new path
- `rg "from '@/components/collections/'"` — should point to new path
- `rg "from '@/components/files/'"` — should point to new path

### Step 5.3 — Build & verify
- `npm run build` — no errors
- `npm run lint` — clean
- Manual check: login, create collection, create field (simple + advanced), create item, view files

---

## Execution Order (safe approach)

```
Phase 1  →  no risk, just new files + shared utils
Phase 2  →  create new files  →  DELETE old file LAST
Phase 3  →  create new files  →  REPLACE page import LAST
Phase 4  →  create new files  →  REPLACE imports LAST
Phase 5  →  cleanup
```

**Each phase must pass `npm run build` before moving to the next.**

The pattern: **create new → verify build → swap import → verify build → delete old**
This guarantees zero downtime and no corruption.

---

## Verified state (2026-12-10)

### Landed ✅

| Area | Evidence |
|---|---|
| `fields/` | `FieldTypeDrawer/{index,SimpleMode,AdvancedMode,constants}.tsx` + `tabs/{Schema,Field,Interface,Relationship}` + `interfaces/*` + `hooks/useAdvancedFieldForm.ts` |
| `items/ItemForm/` | `index.tsx`, `ItemFormField.tsx`, `useItemForm.ts`, `fields/{String,Text,Number,Boolean,Date,Image,Files,M2O,O2M,M2M}Field.tsx`, `interface-fields.tsx` |
| item detail page | 6 lines — composes `ItemForm` |
| shared | `shared/constants/fieldTypes.ts`, `shared/utils/format.ts`, `shared/ui/*` |
| profile | 120 lines |

### Remaining ❌

- [ ] **Items table** — `features/items/components/ItemsTable/` exists but is empty; the table,
      column menu, pagination, selection and the filter bar all live in
      `app/…/content/[collection]/page.tsx` (**481 lines**). Extract `index.tsx`,
      `TableHeader`, `TableRow`, `TablePagination`, `useItemsTable` per the target tree,
      keeping the filters integration intact.
- [ ] **Collections area** — `features/collections/` is empty; `src/components/collections/CreateCollectionForm.tsx`
      (323) and `DataModelList.tsx` (208) are still in the legacy `components/` folder. Move to
      `features/collections/components/{CreateCollectionForm,DataModelList}/` and split.
- [ ] **Files area** — `features/files/` is empty; `app/…/files/FilesPageContent.tsx` (**678 lines**,
      file page is 19) holds grid + folder tree + upload + move/delete. Extract per the target tree
      (`FileGrid`, `FileCard`, `FolderTree/`, `FileUploader`, `MoveFilesDialog`, `FileLibraryDrawer/`).
- [ ] Delete the empty placeholder dirs after migration (`features/items/components/ItemsTable`,
      `features/collections`, `features/files` are either empty or unused).

**Priority:** LOW — the refactor already delivered its goal for the two hottest areas (field
creation, item editing). The remainder is mechanical and can ride along with the next UI task in
those areas rather than as standalone work.

---

## Completion (2026-12-11)

| Remaining item | Outcome |
|---|---|
| Items table | `features/items/components/ItemsTable/` (`ItemsTable`, `TableHeader`, `TableRow`, `TablePagination`, `useItemsTable`); page 481 → 325 (`docs/archive/items-table-extract.md`) |
| Collections | `features/collections/` (`DataModelList`, `CreateCollectionForm/{constants,tabs,index}`); legacy folder deleted (`docs/archive/collections-extract.md`) |
| Files | `features/files/components/FilesPageContent/` (toolbar, `FileCard`, `FolderTile`, 3 dialogs); page content 678 → 259 (`docs/archive/files-extract.md`) |
| Empty placeholder dirs | gone — all three feature folders are populated |

Not in this plan's scope (tracked as **ISS-011**): `components/fields/{FieldForm,FieldTypeCard}`
and `components/files/FileLibraryDrawer` still live under `src/components/`; `components/auth`
is layout-level. Moving those is a follow-up, not part of the plan above.
