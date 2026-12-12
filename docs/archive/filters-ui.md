# Task: filters UI for the items list

> **Status:** ✅ COMPLETED 2026-12-10 · **Priority:** MEDIUM · **Area:** frontend · **Created:** 2026-12-10

## Problem / Goal

The backend ships a full Directus-style filter engine (`?filter[...]`, dot paths, `_and`/`_or`,
`_some`/`_none`, `_count`, `?search`) — see `docs/archive/filters-api.md` — but the admin panel
only exposes a search box. Users cannot narrow a list by status, date, relation, etc.

Goal: a filter bar on the items list that builds valid `?filter` params, keeps them in the URL,
and clears/resets cleanly. Backend is DONE — this is frontend-only.

## Plan

- [x] Read the backend contract (`docs/archive/filters-api.md` § Syntax, § Operators) and verify against the live API with curl.
- [x] Add a typed filter model + serializer in `src/lib/api/items.ts`: condition list → nested JSON string; AND/OR groups; no-arg operators; array operators; relation paths; `_count`.
- [x] Field picker: operators derived from `field.type` / `field.meta.special`; relation paths for m2o/o2m/m2m with `_some`/`_none`; counts for o2m/m2m only.
- [x] Filter bar UI in `src/features/items/components/filters/` — add/remove rows, AND/OR toggle, "Clear all", active count badge.
- [x] URL state: editor model in `?filters=`, hydrated on mount and on `popstate`; API filter derived from it.
- [x] Wire into `useItems(collectionName, { page, limit, search, filter })` (hook already accepted `filter`; no change needed).
- [x] Empty state "No items match these filters" + clear button, distinct from "No Items".
- [x] Validate before sending: incomplete rows block Apply; restored fields that no longer exist are dropped.
- [x] `npx tsc --noEmit` + `npm run build`; update task file (per assignment, `docs/progress.md` is owned by a parallel agent).

## Files

| File | Change |
|---|---|
| `frontend/src/lib/api/items.ts` | filter types, operator/value-kind constants, `isConditionComplete`, `buildFilterObject`, `serializeFilters`, `encodeFiltersParam`, `decodeFiltersParam` |
| `frontend/src/features/items/components/filters/field-options.ts` | **new** — field/count/relation-path options, operator sets, labels |
| `frontend/src/features/items/components/filters/FilterBar.tsx` | **new** — filter bar, condition rows, logic toggle, apply/clear, URL-safe sanitisation |
| `frontend/src/app/admin/(dashboard)/content/[collection]/page.tsx` | filter state + URL sync, `filter` passed to `useItems`, filtered empty state |
| `frontend/src/lib/query/hooks/items.ts` | unchanged (already forwards `filter`) |

## Result

The items list now has a collapsible **Filters** bar (badge = number of applied conditions).
Each row is `field → operator → [modifier] → value`, with an AND/OR switch, per-row remove,
"Clear all" and "Apply filters". Applied filters reset to page 1, are stored in
`?filters=<json>` and are restored on reload, direct link and back/forward.

Serialized filter is always a single explicit-JSON `?filter=<json>` value, e.g.
`{"_or":[{"title":{"_contains":"First"}},{"title":{"_contains":"Second"}}]}`,
`{"categories":{"_some":{"name":{"_eq":"Text Post"}}}}`,
`{"categories":{"_count":{"_gte":1}}}`.

### Backend contract verified (live API, 2026-12-10)

| Case | Result |
|---|---|
| `_eq/_neq/_lt/_lte/_gt/_gte/_contains/_ncontains/_starts_with/_ends_with` | correct totals |
| `_in` / `_nin` (`[]` bracket form and JSON array) | correct |
| `_between` (JSON array) | correct |
| `_null/_nnull/_empty` | correct |
| `_and` / `_or` as JSON arrays with numeric-free objects | correct |
| m2o path (`author.name`), o2m path (`posts.title`), m2m path (`categories.name`) | correct |
| `_some` / `_none` on m2o, o2m, m2m | correct |
| `_count` on o2m / m2m | correct (`_count` on m2o → 400, so the picker never offers it) |
| explicit JSON `filter=` with all of the above | correct — this is why the UI always sends one JSON param |
| unknown field / invalid operator | 400 (UI never produces these) |

### UI verified (headless Firefox against `next dev -p 3001` → live API)

- title `_contains First` → 1 row, badge `1`, `?filters=` present; reload restores it.
- `categories → name` `_some` `_eq Text Post` → 1 row (First Post).
- `categories → name` `_none` `_eq Text Post` → 1 row (Second Post).
- `categories (count)` `_eq 1` → 1 row (matches backend `_count` result).
- two title conditions + `OR` → 2 rows; the serialized `_or` array is valid.
- `title` `_in "First Post, Second Post"` → 2 rows.
- `id` `_between 1 … 1` → 1 row; two `From/To` inputs render for `_between`.
- `is null` renders no value input; switching to `equals` with an empty value disables Apply and shows "1 condition still needs a value."
- empty result shows **"No items match these filters"** (not "No Items"); its Clear filters button restores all rows, drops the badge and clears `?filters=`.
- restored `?filters=` with an unknown field (`ghost`) is dropped before fetching: all rows show, param removed, no 400.
- `authors` page: o2m options (`posts → title`, `posts (count)`) appear; `created_at` offers date operators; `_in` on a date field renders a text input with `value1, value2` hint (not a single-date input).

`npx tsc --noEmit` clean, `npm run build` clean. Dev server on :3001 stopped afterwards; :3000 was not touched.

## Notes / Findings

- **URL param is `filters`, not `filter`.** It stores the editor model (`logic`, `conditions`
  with `valueKind`/`kind`/relation metadata) so refresh/back can rebuild the form exactly. The
  API filter is derived via `serializeFilters`; the raw editor model is never sent.
- **m2m alias has no relation row of its own.** It is resolved like `M2MField` does: find the
  junction side pointing at this collection, then the other side of the same junction. o2m uses
  the hidden m2o's `oneField`. m2o uses `collection`+`field`.
- **Only real columns are offered.** `ALIAS` fields are excluded (they would 400); `file_metas`
  relations are not expanded because their useful fields (`url`) are virtual. File/image columns
  are filterable as UUID.
- **`_in`/`_nin` input is comma-separated**, so a value containing a comma cannot be expressed.
  Acceptable for the seeded content; would need a tag input later.
- **Operator/value-kind gating:** `_empty`/`_nempty`/`_contains*`/`_starts_with`/`_ends_with`
  are string-only; numeric/date get comparison + `_between`; booleans get `_eq/_neq/_null/_nnull`;
  uuid gets `_eq/_neq/_in/_nin/_null/_nnull`.
- **Not exercised live:** boolean predicates (no boolean field exists in `authors`/`categories`/
  `posts`), and date comparisons on non-null data (`authors.created_at` is null). Types and
  rendering were checked, but no live predicate was run for those two.
- **Restore-time validation race (fixed in-task):** the first version dropped URL-restored
  conditions whenever the field picker options did not yet contain the key, which happened for
  relation paths because the store snapshot can resolve after `fields`. It now keeps relation
  paths whose top-level field still exists on the collection, and only drops unknown columns.
  Re-verified: a `categories.name` URL restores (1 row, badge 1, param kept); a `ghost` field
  URL is dropped (all rows, param removed).
- **Existing gaps noticed, not fixed (out of scope):**
  - the items list has no API-error surface — a 400 would be silent; the UI-side validation is
    the current guard.
  - the list search box is not part of the URL (only filters are), so a shared link keeps
    filters but not search.
  - relation pickers elsewhere still request `limit: 100` with no search (ISS-013).
- No backend, `docs/`, or `docs/progress.md` changes were made.
