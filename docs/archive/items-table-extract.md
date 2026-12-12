# Task: extract the items table from the collection list page

> **Status:** ✅ COMPLETED 2026-12-10 · **Priority:** LOW · **Area:** frontend · **Created:** 2026-12-10

## Problem / Goal

`app/admin/(dashboard)/content/[collection]/page.tsx` is 481 lines: data fetching, URL
filter state, column menu, table header/rows, selection, pagination and the delete dialog all
live in one component. `features/items/components/ItemsTable/` exists but is empty (R-020
drift, ISS-011). Slice 1 of `tasks/frontend-refactor-plan.md` is to extract the table without
changing behaviour.

Goal: a presentational `ItemsTable` + `TablePagination` + a small `useItemsTable` hook, with
the page reduced to the shell. **Zero behaviour change** — same DOM, classes, selection
semantics, pagination thresholds and `?filters=` handling.

## Plan

- [x] `src/features/items/components/ItemsTable/useItemsTable.ts`: column visibility state
      (`showColumns`, defaults for the first N fields) and `visibleFields`; expose
      `toggleColumn`. Move the logic verbatim from the page — no new defaults.
- [x] `TableHeader.tsx`: select-all checkbox (same `opacity` / hover classes and the
      `selectedIds.size === items.length` rule), field headers with the divider span, and the
      eye menu (open state stays local to the header).
- [x] `TableRow.tsx`: one row (selection checkbox, visible cells, trailing spacer cell).
- [x] `TablePagination.tsx`: total label, prev/next with the same disabled rules, rendered only
      when `totalPages > 1`.
- [x] `ItemsTable.tsx`: composes header + body from props (`items`, `visibleFields`,
      `selectedIds`, `onToggle`, `onToggleAll`); the page keeps the empty state, fetching,
      filters, selection, bulk delete and confirm dialog.
- [x] Rewire `page.tsx` to the new components/hook; delete the inline markup.
- [x] Tests (Vitest + RTL, no API/router): `TablePagination` (label singular/plural, hidden
      when one page, disabled boundaries, callbacks) and the column-visibility helper
      (`toggleColumn` keeps one column visible / restores defaults).
- [x] Verify: `npm test`, `npx tsc --noEmit`, `npm run build`; if a browser is available,
      `next dev -p 3001` → list, search, filters, column menu, select-all, pagination still work.

## Notes / Findings

- Target tree in `tasks/frontend-refactor-plan.md`; this task is the **items-table slice only**.
  Collections (`components/collections/`) and files (`FilesPageContent.tsx`) stay for later.
- Do not touch `features/items/components/filters/**` or `ItemForm/**`; the filter bar and
  `?filters=` URL restore must keep working exactly as-is.
- Selection is page-level state (the bulk-delete toolbar reads it) — keep it there.
- `total`/`totalPages` come from `useItems`; do not recompute from `items.length`.
- Do **not** edit `docs/progress.md` / `docs/rules.md`; the coordinator owns memory.
  `npm run lint` is unconfigured — use `npm test` + `tsc` + `npm run build`. Use port 3001 for a
  dev server; never kill `:3000`.
- Record any gap or intentional deviation in this file's Notes and report it back.

---

## Result

| File | Lines | Role |
|---|---|---|
| `features/items/components/ItemsTable/useItemsTable.ts` | 57 | column visibility: `showColumns` seeded from `meta.hidden`, `sortedFields`, `visibleFields`, `toggleColumn` |
| `features/items/components/ItemsTable/TableHeader.tsx` | 100 | select-all checkbox, field headers + divider span, local eye menu |
| `features/items/components/ItemsTable/TableRow.tsx` | 61 | selection checkbox, visible cells, trailing spacer, row → detail nav |
| `features/items/components/ItemsTable/TablePagination.tsx` | 53 | total label, prev/next, renders `null` when `totalPages <= 1` |
| `features/items/components/ItemsTable/ItemsTable.tsx` | 60 | composes header + rows from props |
| `app/admin/(dashboard)/content/[collection]/page.tsx` | **481 → 325** | shell only: fetching, filters/URL, selection, bulk delete, confirm, empty states, loader |
| `features/items/components/ItemsTable/TablePagination.test.tsx` | new | 5 RTL tests |
| `features/items/components/ItemsTable/useItemsTable.test.ts` | new | 4 hook tests |

Markup, Tailwind classes, `selectedIds.size === items.length && items.length > 0`, the
`opacity-0 group-hover:opacity-100` reveal rule, per-column divider span and the trailing
spacer cell are byte-for-byte the same. `total`/`totalPages` still come from `useItems`;
selection stays page-level (the bulk-delete toolbar still reads it); `?filters=` hydration,
`commitFilters` and `FilterBar` are untouched, as is the `filters/**` and `ItemForm/**` code.

### Commands (from `frontend/`)

| Command | Result |
|---|---|
| `npm test` | **86 passed** (7 files): 26 serializer, 23 validation, 15 payload, 12 field-options, 5 `TablePagination`, 4 `useItemsTable`, 1 RTL foundation |
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0, compiled + 10/10 static pages |

### Notes / deviations

- **`ItemsTable.tsx` (not `index.tsx`)** — followed this task's explicit file list; the page
  imports the module by name. Rename to `index.tsx` later if the plan's tree is preferred.
- **Hook scope** — `useItemsTable(fields)` returns `sortedFields` + `showColumns` in addition to
  `visibleFields`/`toggleColumn`, because the eye menu must list hidden columns. Search,
  fetching and page state stay in the page (the target tree sketched search inside the hook).
  Defaults are the real ones (`!meta.hidden`, seeded once per new field) — the plan's "first N
  fields" was never implemented and was not invented here.
- **`TablePagination` guard + clamping inside the component** — it renders `null` at one page
  and clamps to `[1, totalPages]`; the page simply passes `setPage`. Same disabled rules
  (`page <= 1` / `page >= totalPages`).
- **`TableRow` uses `useRouter` directly** (same `router.push` URL as before) instead of an
  `onRowClick` prop, so no prop-drilling of navigation; neither new test renders a row, so no
  router is needed under test.
- **No browser pass** — Chrome is not available in this environment, so the visual/DOM
  equivalence was verified by reading the markup and by `next build` only.

### Coordinator verification (2026-12-10)

- Read all five new files: header/row/pagination markup matches the previous inline markup
  (classes, divider span, select-all reveal rule, trailing spacer), selection stays page-level,
  `total`/`totalPages` still come from `useItems`, and the page keeps the conditional empty
  state + fetching spinner.
- `sortOrder` is non-optional in `FieldMetaResponseDto`, so dropping the old `?? 0` is safe.
- `npm test` → **86 passed (7 files)**; `npx tsc --noEmit` clean; `npm run build` exit 0, 10/10.
- No browser pass available; parity rests on identical markup and the build.
