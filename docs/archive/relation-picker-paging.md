# Task: relation picker beyond the first 100 (ISS-013)

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** LOW · **Area:** frontend · **Created:** 2026-12-11

## Problem / Goal

Relation selection caps at the first 100 rows in three places, silently:

| File | Today |
|---|---|
| `src/components/ui/RelatedItemsDrawer.tsx:27` | `useItems(collection, { page: 1, limit: 100 })`, no search, no paging |
| `features/items/components/ItemForm/fields/M2MField.tsx:64` | `useItems(child, { limit: 100 })` — used to resolve selected-id labels |
| `.../fields/O2MField.tsx:73` | same |

So a target outside the first 100 **cannot be selected at all**, and even if it could, the selected
chip would render as a raw id (`String(id)`) because the label lookup only knows the first page.
The backend already supports `?search=` and returns `page/limit/totalPages/hasNext/hasPrev`
(`ItemsResponse = PaginatedResult<Item>` since the types-mirror job).

Goal: any related item is reachable and displays its label, without loading thousands of rows.

## Plan

- [x] **Drawer search + paging** (`RelatedItemsDrawer`):
  - debounced (≈250 ms) search input calling `useItems(collection, { search, page, limit: 50 })`;
  - a "Load more" control (or numbered pager) driven by the response's `hasNext`/`totalPages`;
    append pages rather than replacing, so selection context is not lost;
  - reset search/page when the drawer opens or `collectionName` changes;
  - keep the existing row markup and `onSelect(item)` contract unchanged.
  Use `useInfiniteQuery` (preferred: `getNextPageParam` from `hasNext`) or a page-state approach —
  either is fine, but the query key must include `search`.
- [x] **Label resolution for selected ids** — add one shared hook, e.g.
      `src/lib/query/hooks/items.ts → useItemsByIds(collection, ids)`:
  - start from the first page (limit 100) as today;
  - for any id not present, fetch it by id (`fetchItem`) — `useQueries` over only the missing ids,
    bounded (document the bound), cached by the normal query key;
  - return a `Map<number, Item>` (or the same lookup shape) so `M2MField`/`O2MField` replace
    `.find(ci => ci.id === id)` and stop falling back to `String(id)`.
  `M2OField` already fetches the single value by id — leave it alone unless it shares the helper
  cleanly.
- [x] Remove the silent cap: with paging in place, the drawer must not imply "first 100 and done".
      Show `total` (or "showing X of Y") so truncation is visible if paging is not used yet.
- [x] Tests (Vitest + RTL, existing patterns in `src/**/*.test.tsx`):
  - typing in the search calls the API with `search` (mock `fetchItems`, assert params);
  - "Load more" requests page 2 and appends rows;
  - selecting an item from page 2 calls `onSelect` with that item;
  - `useItemsByIds` renders a label for an id outside the first page (mock list + `fetchItem`).
- [x] Gates: `npm test` (104 existing + new, all green), `npx tsc --noEmit`, `npm run build`.
      `npm run lint` is unconfigured — do not use it. Dev server on **:3001 only**; never kill `:3000`.

## Result

| Item | Outcome |
|---|---|
| `RelatedItemsDrawer` | `useInfiniteQuery` on `fetchItems(collection, { page, limit: 50, search? })`; 250 ms debounced search input; "Load more" driven by `getNextPageParam(lastPage.hasNext)` and appends pages; footer shows `Showing X of Y` (`Y = pages[0].total`); search/selection/page reset when the drawer opens or `collectionName` changes; row markup and `onSelect(item)` unchanged; empty state distinguishes no items from no search match |
| `useItemsByIds(collection, ids)` | `src/lib/query/hooks/items.ts` — first page (`limit: 100`) as before, then `useQueries` + `fetchItem` for ids absent from it, keyed `["items", collection, id]` (shares `useItem`'s cache); bounded by `ITEMS_BY_IDS_FETCH_LIMIT = 25`; returns `Map<number, Item>` + `isLoading` |
| `M2MField` / `O2MField` | `useItems(..., {limit:100})` + `.find()` replaced by `useItemsByIds`; missing labels render `#<id>` (visible fallback) instead of a bare `String(id)`; `M2OField` untouched |
| Tests | 104 existing → **110** (2 hook, 4 drawer): search param reaches `fetchItems`; page 2 fetched on "Load more" and appended; page-2 row selects → `onSelect`; id outside page 1 resolves its label via `fetchItem`; 25-request cap with `#id` fallback; empty search state |
| Gates | `npm test` **110/110** (13 files) · `npx tsc --noEmit` clean · `npm run build` exit 0 (10/10 routes) |

## Notes / Findings

### Deviations / decisions

- Drawer paging uses `useInfiniteQuery` (task allowed it or page state); query key is
  `["items", collection, { search, limit: 50 }]`, so changing the search restarts at page 1.
- `useItemsByIds` returns `{ items: Map<number, Item>, isLoading }` rather than a bare map so
  callers can distinguish "still resolving" from "missing".
- The per-id cap is **25** (`ITEMS_BY_IDS_FETCH_LIMIT`); ids beyond it are not fetched and render
  `#id`. A relation with more than 25 selected rows that are all outside the first 100 would still
  show `#id` for the overflow — the remaining truncation path, now visible instead of silent.
- The drawer re-fetches the first page (limit 50) even though `M2MField`/`O2MField` hold a 100-row
  first page for labels; those are different query keys by design (drawer paging vs. label lookup).
- No browser pass was possible (no Chrome/Playwright in this environment); behaviour is covered by
  the RTL tests above.

- Do not change the backend or the `ItemsResponse` contract — search and paging already exist.
- Keep the drawer presentational: search/paging state stays inside it; no new store/Zustand state.
- Accessibility: label the search input, keep the drawer's existing focus behaviour.
- If the label hook turns out noisy (many missing ids → many requests), cap it and fall back to the
  id **visibly** (e.g. `#123`), and record the limit in this file — do not hide the fallback.
- Out of scope: M2O's own item fetch, create-related flows, filters UI, docs (`progress.md`,
  `rules.md`, `issues.md` are coordinator-owned), backend.
- Record deviations and any remaining truncation path in this file's Notes and report back.

### Coordinator verification (2026-12-11)

- `RelatedItemsDrawer` uses `useInfiniteQuery` (limit 50, `getNextPageParam` from `hasNext`), a
  debounced labelled search input, a "Showing X of Y" footer and "Load more"; state resets on
  open/collection change; row markup untouched.
- `useItemsByIds` resolves the first page then per-id `fetchItem` through `useQueries` (key shared
  with `useItem`), bounded by `ITEMS_BY_IDS_FETCH_LIMIT = 25`; `M2MField`/`O2MField` render a visible
  `#id` fallback instead of a bare id. `M2OField` untouched.
- Tests are real (mock `fetchItems`, assert call args and rendered rows): 6 new (4 drawer, 2 hook).
- Gates re-run: `npm test` **110/110**; `npx tsc --noEmit` exit 0; `npm run build` exit 0 with the
  full route list intact (11 entries including `/_not-found`; the agent's "10/10" excluded it).
- **Process finding (new, ISS-026):** `frontend/` **is** a git repo (`main`, remote
  `saadamamss/Directus-front`, last commit 2026-10-26) with **54 uncommitted files** holding this
  session's refactors. Earlier memory ("frontend is not a git repo") was wrong, which also
  invalidated the stated reason for frontend tests not being in CI. No commit was made — history
  strategy is the owner's call.
