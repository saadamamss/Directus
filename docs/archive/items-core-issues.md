# Task: Items Module — Frontend Core Issues

> ⚠️ **SUPERSEDED 2026-12-10** — remaining work moved to `docs/archive/item-form-ux.md`.
> Closed items below; archived for history only.
>
> **Status:** SUPERSEDED · **Priority:** — · **Area:** frontend · **Created:** 2026-05-23

**Date:** 2026-05-23
**Priority:** High
**Estimated time:** 6-10 hours

## Objective

Fix critical gaps in the frontend items module: relation field rendering, backend search support, type coercion, and UX polish.

---

## Current State

- Items add/edit form at `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx` (812 lines)
- Items list at `frontend/src/app/admin/(dashboard)/content/[collection]/page.tsx` (386 lines)
- Backend `ItemsService.cs` has full relation resolution logic (M2O, O2M, M2M, file, files) but **frontend doesn't render any relation fields**
- List page sends `?search=` param but **backend `FindManyAsync` ignores it**
- Type coercion has edge cases (slider returns string, number handling inconsistent)
- No error display, no unsaved changes detection, no toast feedback

---

## Issue 1: Relation Fields Not Rendered

**Severity:** Critical

The `renderField` function in `[id]/page.tsx` has no cases for relation interfaces. Fields with `interface: "m2o" | "o2m" | "m2m"` fall through to the default STRING input, rendering their FK value as plain text. Users cannot set or modify relations from the form.

**What needs to be done:**

1. **M2O Field** (`interface: "m2o"` / `special: "m2o"`)
   - Render as searchable `<Select>` dropdown
   - Fetch items from the related collection via `fetchItems(relatedCollection, { limit: 100 })`
   - `Field.options` should contain `{ relatedCollection: "authors" }` — verify the shape
   - On select: set the FK value (`PATCH .../items/{collection}/{id}`)
   - Show display value (label field) not just raw ID

2. **O2M Field** (`interface: "o2m"` / `special: "o2m"`)
   - Display count badge + expandable list of related items
   - Fetch via `fetchItems(relatedCollection, { search: currentItemId })` — or use `?fields=` resolution
   - "Add new" button → navigate to create form with pre-filled FK
   - Read-only display (FK is on the other table)

3. **M2M Field** (`interface: "m2m"` / `special: "m2m"`)
   - Show list of currently attached related items
   - "Add" button opens dialog to search and select from junction collection
   - "Remove" button per item
   - Needs junction attach/detach API endpoints (backend: `POST/DELETE /api/items/{collection}/{id}/junction/{junctionField}`)

4. **File Field** (`interface: "file"`)
   - Already partially implemented under `interface: "image"` — but `"file"` (non-image uploads) is missing
   - Show file preview (icon for non-images), download link, replace/remove buttons

5. **Dynamic renderer dispatch**
   - Create a clean mapping: `interface` → component
   - Extract field components into `components/` subfolder for maintainability

**Files to modify:**
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx` — add relation cases
- `frontend/src/lib/api/items.ts` — add `fetchItems` with collection name param for related data
- `backend/Items/ItemsController.cs` — add junction attach/detach endpoints

---

## Issue 2: Backend Search/Filter Unsupported

**Severity:** High

The list page at `page.tsx:60-64` sends `?search=` to `GET /api/v1/items/{collection}`, but `ItemsService.FindManyAsync` ignores the search parameter entirely. The backend `QueryItemsDto` only has `Page`, `Limit`, and `Fields` — no `search` or `filter` support.

**What needs to be done:**

1. **Backend**: Add `Search` and `Filter` properties to `QueryItemsDto`
2. **Backend**: Update `ItemsService.FindManyAsync` to:
   - Parse a `search` string and apply `WHERE` clause on searchable fields (`FieldMeta.Searchable == true`)
   - Support a Directus-style `filter` JSON parameter (e.g., `{"title": {"_eq": "hello"}}`)
3. **Backend**: Ensure search respects `FieldMeta.Searchable` flag
4. **Frontend**: Verify search input in list page works end-to-end
5. **Frontend**: Show clear feedback when search returns no results

**Files to modify:**
- `backend/Items/DTOs/QueryItemsDto.cs` — add Search + Filter
- `backend/Items/ItemsService.cs` — implement search/filter in `FindManyAsync`
- `backend/Common/QueryBuilder/QueryBuilderService.cs` — add dynamic WHERE clause support

---

## Issue 3: Type Coercion Edge Cases

**Severity:** Medium

The form has several type coercion issues:

1. **Slider** (`interface: "slider"`): `e.target.value` is always a string. Need to `Number()` coerce before setting state.
2. **Number inputs**: Empty string `""` is passed to backend instead of `null`. Backend may reject `""` for numeric columns.
3. **Boolean toggle**: `onCheckedChange` receives `boolean | "indeterminate"` — should guard against `"indeterminate"`.
4. **Date fields**: No timezone handling. Backend expects ISO strings but local date strings may not include timezone.
5. **Color field**: Native color input returns hex like `#000000` — fine, but no validation if field.options has color presets.
6. **Default values**: `useEffect` sets defaults only on create — but if field type changes after collection edit, defaults are stale.

**What needs to be done:**

1. Coerce slider value to number
2. Convert empty number strings to `null`
3. Guard boolean toggle against `"indeterminate"`
4. Handle date → ISO string conversion
5. Review default value logic

**Files to modify:**
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx`

---

## Issue 4: Form UX Improvements

**Severity:** Medium

1. **No error display**: Mutation errors are caught silently (`/* error handled by react query */`). Users see no feedback on save failure.
2. **No unsaved changes detection**: Navigating away loses form data without warning.
3. **No success toast**: After save, user is redirected immediately — no confirmation.
4. **Loading states**: Single spinner for everything — no skeleton per field section.
5. **Readonly system fields**: The `id` field shows `—` but system fields like `created_at`, `updated_at` are hidden via `!f.isSystem` filter — inconsistent.
6. **No field validation indicators**: Required fields have `*` but no visual validation on blur/submit.

**What needs to be done:**

1. Add toast/alert component for mutation success/error feedback
2. Implement `beforeunload` handler for unsaved changes
3. Add inline field validation (required fields highlighted on submit attempt)
4. Show field-level error messages from API validation errors
5. Improve loading state with per-section skeleton

**Files to modify:**
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx`

---

## Issue 5: API Client Response Handling

**Severity:** Medium

The Axios interceptor in `client.ts:27-29` unwraps `{ data: ... }` responses. However:
- The backend returns `ApiResponse<T>` format: `{ success, message, code, data }`
- The interceptor only unwraps one level (`response.data.data`)
- For error responses, the interceptor doesn't unwrap — raw error reaches the mutation
- Some endpoints (like `fetchCollections`) don't use `ApiResponse<T>` wrapper — they return the array directly
- This inconsistency causes type confusion

**What needs to be done:**

1. Audit all API responses to confirm the response shape
2. Make the interceptor handle both wrapped and unwrapped responses
3. Extract error message from `ApiResponse.message` on failure
4. Standardize: either all endpoints use `ApiResponse<T>` or none do

**Files to modify:**
- `frontend/src/lib/api/client.ts`
- `frontend/src/lib/api/items.ts`
- `frontend/src/lib/api/fields.ts`
- `frontend/src/lib/api/collections.ts`

---

## Recommended Order

1. **Issue 2** — Backend search — unblocks frontend search feature
2. **Issue 1** — Relation fields — biggest missing feature, highest impact
3. **Issue 3** — Type coercion — quick fixes, prevents data corruption
4. **Issue 5** — API client — fixes error handling for all features
5. **Issue 4** — UX — polish pass after everything works

---

## Files to Create/Modify Summary

**Backend:**
- `backend/Items/DTOs/QueryItemsDto.cs` — add Search + Filter fields
- `backend/Items/ItemsService.cs` — implement search/filter, junction attach/detach
- `backend/Items/ItemsController.cs` — add junction endpoints
- `backend/Common/QueryBuilder/QueryBuilderService.cs` — dynamic WHERE support

**Frontend:**
- `frontend/src/app/admin/(dashboard)/content/[collection]/[id]/page.tsx` — major rework
- `frontend/src/lib/api/items.ts` — add search/filter params, junction API calls
- `frontend/src/lib/api/client.ts` — fix response unwrapping and error extraction
- `frontend/src/lib/query/hooks/items.ts` — add junction mutation hooks

## Notes

- Always read the file first before editing
- Test each issue fix in isolation
- Verify backend changes with `curl` or Postman before connecting frontend
- Use existing Radix UI components (`Select`, `Dialog`, `Checkbox`) for consistency
- Follow existing Tailwind v4 patterns (border-2, color tokens like `#111827`)

---

## Status review (2026-12-10)

| Plan item | Verdict |
|---|---|
| Issue 1 — relation fields rendered (m2o/o2m/m2m/file) | **done** — `ItemForm/fields/*`, `ItemFormField` dispatch; verified 2026-12-10 |
| Issue 2 — backend search/filter | **done** — `docs/archive/filters-api.md`, now also consumed by the filter bar (`docs/archive/filters-ui.md`) |
| Issue 3 — coercion edge cases | **partly moved** — slider/boolean/empty-number already handled by `buildItemPayload`; the `NUMBER_TYPES` gap and unknown file keys move to `item-form-ux.md` |
| Issue 4 — form UX | **partly done, partly moved** — success/error toasts exist; unsaved-changes guard, required-field gating and field-level errors move to `item-form-ux.md` |
| Issue 5 — API client response handling | **done** — `client.ts` unwraps `{data}` and copies `message` onto the error; backend always returns the envelope for covered exceptions |
| Old file paths (`app/.../[id]/page.tsx` 812 lines, `backend/Items/...`) | stale — the page is 6 lines, logic lives in `components/ItemForm/` and the Items room |

Remaining work: `tasks/item-form-ux.md`.
