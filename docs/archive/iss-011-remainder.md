# Task: finish ISS-011 — move the last legacy components under `features/`

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** LOW · **Area:** frontend · **Created:** 2026-12-11

## Problem / Goal

R-020 says features live in `src/features/<domain>/`, but two leftovers still sit in the old
`src/components/` tree even though only one feature imports them:

- `src/components/fields/FieldForm.tsx` (278 lines) and `src/components/fields/FieldTypeCard.tsx`
  (138 lines) are imported **only** by `features/fields/components/FieldTypeDrawer/SimpleMode.tsx`.
- `src/components/files/FileLibraryDrawer.tsx` (288 lines) is imported **only** by
  `features/items/components/ItemForm/index.tsx`.

`FileLibraryDrawer` also carries a third copy of `formatFileSize`, identical to
`@/shared/utils/format` (the files page was already deduped in `docs/archive/files-extract.md`).

Goal: move these three files into their feature folders, dedupe `formatFileSize`, delete
`src/components/fields/` and `src/components/files/`, and change no behaviour.

## Plan

- [x] `features/fields/components/FieldTypeDrawer/simple/`: move `FieldForm.tsx` and
      `FieldTypeCard.tsx` (verbatim; fix `"use client"`-only-as-needed, keep props/signatures
      and markup). Update `SimpleMode.tsx` imports; add `simple/index.ts` **only** if it
      genuinely helps (otherwise import the two files directly).
- [x] `features/files/components/FileLibraryDrawer/index.tsx`: move the drawer verbatim and
      replace its local `formatFileSize` with the import from `@/shared/utils/format`
      (byte-identical). Update `features/items/components/ItemForm/index.tsx` import.
- [x] Delete `src/components/fields/` and `src/components/files/` (both become empty).
      **Do not touch** `src/components/auth/AuthGuard.tsx` — it is mounted by the dashboard
      layout and is arguably shared/layout-level.
- [x] Check for stragglers: `grep -rn "components/fields\|components/files" src` → no hits.
- [x] Tests (Vitest + RTL, no API/router): `FieldTypeCard` — renders the label, calls `onClick`,
      and the `selected` prop flips the selected classes (`border-primary`). `FieldForm` fetches
      `fetchFieldTypes` on mount, so leave it untested (covered by `tsc`/build) unless mocking is
      trivial.
- [x] Verify: `npm test` (currently 101 — keep them all green), `npx tsc --noEmit`,
      `npm run build`; if a browser is available, `next dev -p 3001` → open a field-type drawer
      (simple mode) and the item form's file-library picker.

## Notes / Findings

- Pure move: same props, same markup, same data flow. No API, state or copy changes.
- `FieldForm` duplicates `simpleTypeToValue` / `simpleTypeToInterface` with
  `FieldTypeDrawer/constants.ts`. **Do not** refactor that here — record it as a follow-up gap.
- Keep `@/components/ui/*` imports as they are (shared UI stays in `src/components/ui/`).
- Do not touch `features/items/**` beyond the one import line in `ItemForm/index.tsx`, and do
  not touch `features/collections/**`, backend, filters or `docs/` (`docs/progress.md`,
  `docs/rules.md`, `docs/issues.md` are coordinator-owned).
- `npm run lint` is unconfigured — use `npm test` + `npx tsc --noEmit` + `npm run build`.
  Dev server on port 3001 only; never kill `:3000`.
- Record any deviation or remaining gap in this file's Notes and report it back.

### Deviations

- **`FileLibraryDrawer` had a second importer.** The task file said it was imported only by
  `ItemForm`, but `src/components/ui/CreateRelatedItemDrawer.tsx:15` also imported it from
  `@/components/files/FileLibraryDrawer`. That single import line was updated to
  `@/features/files/components/FileLibraryDrawer` — otherwise deleting the old folder would
  break the build. Nothing else in `src/components/ui/**` was touched.
- **No `simple/index.ts` barrel.** `SimpleMode.tsx` (a sibling directory) imports
  `./simple/FieldTypeCard` and `./simple/FieldForm` directly; a barrel would add a file with one
  consumer, so it was skipped as the plan allowed.
- **`FieldTypeCard` test asserts the selected styling via `bg-[#FEF2F2]` plus
  `border-primary bg-[#FEF2F2]`.** The unselected variant already carries `hover:border-primary`,
  so a plain `border-primary` check could not distinguish the two states.
- **`FieldForm` left untested** as the plan allowed: it calls `fetchFieldTypes()` on mount and
  would need a module mock for no behavioural coverage gain (the move is verbatim).

### Remaining gaps (follow-ups, not part of this task)

- `FieldForm` still duplicates `simpleTypeToValue` / `simpleTypeToInterface` with
  `FieldTypeDrawer/constants.ts` — dedupe candidate, but it changes data flow slightly (the
  drawer maps types once more in `SimpleMode.handleSave`), so it needs its own reviewed slice.
- `FieldForm` collects values by `document.getElementById(...)` lookups and has a leftover
  `console.log("Save Field — collected data:", ...)`; both are pre-existing and were preserved
  verbatim.
- `FileLibraryDrawer`'s second `useEffect` guards on `currentFolderId === undefined`, which is
  unreachable for a `string | null` state — pre-existing dead guard, kept as-is.
- No browser in this environment, so the simple-mode drawer and the item-form file-library picker
  were not visually verified.

### Result

| Item | Detail |
|---|---|
| `features/fields/components/FieldTypeDrawer/simple/FieldForm.tsx` | moved verbatim (278 lines) |
| `features/fields/components/FieldTypeDrawer/simple/FieldTypeCard.tsx` | moved verbatim (138 lines) |
| `features/fields/components/FieldTypeDrawer/simple/FieldTypeCard.test.tsx` | new, 3 tests (label, `onClick`, `selected` classes) |
| `features/files/components/FileLibraryDrawer/index.tsx` | moved verbatim (283 lines) + local `formatFileSize` → `@/shared/utils/format` |
| `SimpleMode.tsx` | 2 import lines |
| `features/items/components/ItemForm/index.tsx` | 1 import line |
| `src/components/ui/CreateRelatedItemDrawer.tsx` | 1 import line (undocumented second consumer) |
| Deleted | `src/components/fields/`, `src/components/files/` |
| Straggler grep | `grep -rn "components/fields\|components/files" src` → no hits |
| Tests | **104 passed / 11 files** (was 101) |
| Commands | `npm test` exit 0 · `npx tsc --noEmit` exit 0 · `npm run build` exit 0 (11 routes) |

### Coordinator verification (2026-12-11)

- `features/fields/components/FieldTypeDrawer/simple/` holds `FieldForm` + `FieldTypeCard`
  (+ its test); `features/files/components/FileLibraryDrawer/index.tsx` is the moved drawer
  with the shared `formatFileSize`; `src/components/{fields,files}` are gone and
  `grep components/fields|components/files` → none. `src/components/` now only has
  `auth/`, `layout/`, `ui/`, `Logo.tsx`.
- The second importer (`components/ui/CreateRelatedItemDrawer.tsx`) was repointed correctly;
  it is a pre-existing inverted ui→features dependency (now also recorded as **ISS-017**).
- No behaviour change: drawer body/props intact, `FieldTypeCard` markup verbatim, `console.log`
  count unchanged (0 in the drawer).
- `npm test` → **104 passed (11 files, +3)**; `npx tsc --noEmit` clean; `npm run build` exit 0.
