# Task: move `CreateRelatedItemDrawer` into the items feature (ISS-017)

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** LOW · **Area:** frontend · **Created:** 2026-12-11

## Problem / Goal

R-020 keeps shared UI in `src/components/ui/` and features in `src/features/`. One file breaks
that: `src/components/ui/CreateRelatedItemDrawer.tsx` (353 lines) is a *shared-UI* module that
imports three feature modules —

```ts
import ItemFormField from "@/features/items/components/ItemForm/ItemFormField";
import FilesField from "@/features/items/components/ItemForm/fields/FilesField";
import FileLibraryDrawer from "@/features/files/components/FileLibraryDrawer";
```

— and its only consumers are three item-form fields
(`features/items/components/ItemForm/fields/{M2OField,M2MField,O2MField}.tsx`). So the dependency
points the wrong way: `components/ui → features`.

Goal: move the drawer into the items feature, update the three imports, and leave
`src/components/ui/` free of feature imports.

## Plan

- [x] Move `src/components/ui/CreateRelatedItemDrawer.tsx` →
      `features/items/components/ItemForm/CreateRelatedItemDrawer.tsx` (verbatim: same export
      name, props, markup, hooks, behaviour).
- [x] Inside the moved file, its three feature imports become local: `./ItemFormField`,
      `./fields/FilesField`, and `@/features/files/components/FileLibraryDrawer` (unchanged).
      Shared/`lib` imports stay absolute.
- [x] Update the three consumers
      (`ItemForm/fields/{M2OField,M2MField,O2MField}.tsx`) to
      `@/features/items/components/ItemForm/CreateRelatedItemDrawer`.
- [x] `grep -rn "@/features/" src/components` → **no hits** (proves the inversion is gone).
      Do not move `RelatedItemsDrawer.tsx` — it has no feature imports and stays shared.
- [x] Verify: `npm test` (**104 tests**, keep all green), `npx tsc --noEmit`, `npm run build`.
      If a browser is available: `next dev -p 3001` → item form → "create related item" from an
      m2o, o2m and m2m field, and the file picker inside it.

## Notes / Findings

- Pure `mv` + four import lines. The moved file is byte-identical apart from:
  `@/features/items/components/ItemForm/ItemFormField` → `./ItemFormField` and
  `@/features/items/components/ItemForm/fields/FilesField` → `./fields/FilesField`.
  `FileLibraryDrawer` (already absolute under `features/files`) is untouched, as are
  `@/components/ui/drawer`, `@/stores/**`, `@/lib/**` and `@/shared/**`.
- Export name, props (`open`, `collectionName`, `onItemCreated`, `onClose`), every hook
  (`useAppStore`, `useFields`, `useCreateItem`), the file APIs (`uploadFile`, `fetchFileInfo`) and
  all markup/classes are unchanged — 353 lines before and after.
- `RelatedItemsDrawer.tsx` stayed in `src/components/ui/` (no feature imports), per the brief.
- **No new tests added.** The optional `open={false}` smoke test was skipped: `CreateRelatedItemDrawer`
  calls `useFields`/`useCreateItem` and reads `useAppStore().collections`, so its test file would
  need three hook mocks plus the upload API mock to assert "renders nothing" — pure setup churn for
  a verbatim move. Coverage came from the existing 104 tests + `tsc` + `build` instead.
- No browser was available in this environment (no Chrome/Chromium binary), so the runtime
  click-through (m2o / o2m / m2m "create related item" + the file picker inside it) was **not**
  performed. Static gates only: `tsc`, full test suite, production build.

### Deviations

None. Frontend is not a git repo, so the move was done with `mv` (no `git mv`); the old path is
simply gone and the new one appears as a new file.

### Remaining gaps

- `grep -rn "@/features/" src/components` is now empty — there is no other `components/ui → features`
  import left in the tree. ISS-017 has no follow-up items.
- Pre-existing, untouched: the moved drawer carries an unused `FieldResponse` type import
  (was already unused before the move) and an empty `catch (e) {}` in `handleCreate`. Both were
  preserved verbatim because this task is a pure move.

## Result

| File | Change |
|---|---|
| `src/features/items/components/ItemForm/CreateRelatedItemDrawer.tsx` | **new location**, 353 lines moved verbatim; 2 feature imports rewritten to `./ItemFormField` / `./fields/FilesField` |
| `src/components/ui/CreateRelatedItemDrawer.tsx` | **deleted** (old path) |
| `src/features/items/components/ItemForm/fields/M2OField.tsx` | import → `@/features/items/components/ItemForm/CreateRelatedItemDrawer` |
| `src/features/items/components/ItemForm/fields/M2MField.tsx` | import → same |
| `src/features/items/components/ItemForm/fields/O2MField.tsx` | import → same |

| Gate | Result |
|---|---|
| `grep -rn "@/features/" src/components` | **no hits** (exit 1) — inversion gone |
| `grep -rn "components/ui/CreateRelatedItemDrawer" src/` | **no hits** — no stale references |
| `npm test` | **104 / 104 passed** (11 files) |
| `npx tsc --noEmit` | **clean** |
| `npm run build` | **success** (11 routes, middleware; item detail route 13.2 kB unchanged in shape) |
| browser click-through | **not run** — no browser available in this environment |

No API, state, copy, styling or behaviour change. `features/files/**`, `features/collections/**`,
`backend/` and `docs/` were not touched.

### Coordinator verification (2026-12-11)

- Consolidated: `features/items/components/ItemForm/CreateRelatedItemDrawer.tsx` sits beside
  `ItemFormField.tsx`/`fields/`; the two local imports are relative, the file-library drawer stays
  absolute; props/export/markup unchanged.
- `grep -rn "@/features/" src/components` → **none**; `RelatedItemsDrawer.tsx` remains the only
  non-`ui/` file in `src/components/ui/` and has no feature imports, so the inversion is gone
  repo-wide. No stale `components/ui/CreateRelatedItemDrawer` references.
- Three consumers (`M2OField`, `M2MField`, `O2MField`) import the new path.
- `npm test` → **104/104**; `npx tsc --noEmit` clean; `npm run build` exit 0 (11 routes).
- Runtime click-through (m2o/o2m/m2m create-related + file picker) remains unverified — no browser
  in this environment; the move is verbatim and the gates cover imports/typing only.
