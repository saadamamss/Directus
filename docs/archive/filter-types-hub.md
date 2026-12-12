# Task: split the filter model out of the API module (ISS-021)

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** LOW · **Area:** frontend · **Created:** 2026-12-11

## Problem / Goal

R-021 puts every DTO in `src/types/api.ts`, and ISS-012 did that for 25 types. The filter model was
deliberately left behind because it mixes two roles in one file:

| Role | Symbols in `src/lib/api/items.ts` | Belongs |
|---|---|---|
| wire contract | `FilterOperator`, `FilterLogic` | `src/types/api.ts` (type hub) |
| editor state + query building | `FilterValueKind`, `FilterConditionKind`, `FilterCondition`, `FilterGroup`, `NO_VALUE_OPERATORS`, `ARRAY_OPERATORS`, `EMPTY_FILTER_GROUP`, `newFilterCondition`, `hasValueOperator`, `isConditionComplete`, `conditionToNode`, `buildFilterObject`, `serializeFilters`, `encodeFiltersParam`, `decodeFiltersParam` | beside the filter UI |

`items.ts` becomes a plain API module again (fetch/CRUD only). This is a **move**, not a redesign:
signatures, defaults and serialized output stay byte-identical.

## Plan

- [x] In `src/types/api.ts`, add `FilterOperator` and `FilterLogic` **verbatim** (keep the comment
      block explaining the Directus-style wire format). The hub stays import-free.
- [x] Create `src/features/items/components/filters/filter-model.ts` and move the editor symbols
      above **verbatim**, importing `FilterOperator`/`FilterLogic` with `import type` from
      `@/types/api`. No logic edits — copy the functions, their order and their comments.
- [x] Create `src/features/items/components/filters/filter-model.test.ts` from the filter half of
      `src/lib/api/items.test.ts` (the `serializeFilters`/gating/relation/count blocks and their
      imports). Keep the remaining network tests where they are; delete test cases from `items.ts`
      tests only if they moved.
- [x] `src/lib/api/items.ts`: delete the moved code. Keep `Item`/`ItemsResponse` re-exports and the
      fetch/CRUD functions. If a consumer still needs the helpers, update that consumer instead of
      re-exporting a second time.
- [x] Update the three consumers to import from the new module:
      - `features/items/components/filters/FilterBar.tsx`
      - `features/items/components/filters/field-options.ts`
      - `app/admin/(dashboard)/content/[collection]/page.tsx`
      (the page also imports `EMPTY_FILTER_GROUP`, `encodeFiltersParam`, `decodeFiltersParam`,
      `isConditionComplete`, `serializeFilters`, `FilterGroup`.)
- [x] Confirm with grep that **no** filter helper/type is still exported from `lib/api/items.ts`, and
      that no non-test file imports a filter symbol from there.
- [x] Verify: `npm test` (**110 existing + moved tests stay green**), `npx tsc --noEmit`,
      `npm run build`. `npm run lint` is unconfigured — do not use it. Dev server on **:3001 only**;
      never kill `:3000`.

## Result

| Item | Outcome |
|---|---|
| Symbols moved to `src/types/api.ts` (type-only, import-free) | `FilterOperator`, `FilterLogic` — verbatim, with the Directus wire-format comment kept above them |
| Symbols moved to `filters/filter-model.ts` | `FilterValueKind`, `FilterConditionKind`, `FilterCondition`, `FilterGroup`, `NO_VALUE_OPERATORS`, `ARRAY_OPERATORS`, `EMPTY_FILTER_GROUP`, `newFilterCondition`, `hasValueOperator`, `isConditionComplete`, `conditionToNode`, `buildFilterObject`, `serializeFilters`, `encodeFiltersParam`, `decodeFiltersParam` (+ their private helpers `coerce`, `conditionValue`, `isPlainObject`, moved verbatim) |
| `src/lib/api/items.ts` | Filter section deleted; now only `Item`/`ItemsResponse` re-exports and fetch/CRUD. No second re-export. Grep confirms zero filter symbols left and no non-test import of one |
| Consumers repointed | `filters/FilterBar.tsx` → `./filter-model` (`FilterOperator` from `@/types/api`); `filters/field-options.ts` → editor kinds from `./filter-model`, `FilterOperator` from `@/types/api`; `app/admin/(dashboard)/content/[collection]/page.tsx` → `@/features/items/components/filters/filter-model` |
| Test placement | New `filters/filter-model.test.ts` holds all 26 moved filter tests (serialize/relations/counts/gating/`isConditionComplete`/URL round-trip). `src/lib/api/items.test.ts` deleted — it contained **only** filter tests, so nothing became a network test; there were no fetch/CRUD tests to keep |
| `npm test` | **110/110 passed**, 13 files, exit 0 (filter-model.test.ts 26) |
| `npx tsc --noEmit` | exit 0 |
| `npm run build` | exit 0, 10/10 routes |

## Notes / Findings

- Deviation: `src/lib/api/items.test.ts` was removed rather than trimmed. Its whole content was the filter block (the file's only reason to `vi.mock("./client")`), so after the move it would have been an empty suite. The API functions in `items.ts` remain untested, exactly as before — no coverage was lost.
- Split imports in the two filter files: `FilterOperator` (wire) comes from `@/types/api`, while the editor types come from `./filter-model`, which keeps the single-source direction `types → filter-model → UI`.
- Left as observed, not moved: `conditionToNode`/`buildFilterObject` remain in `filter-model.ts` (they build the wire payload but are used only by the URL/serialization path next to the UI, and the hub must stay type-only).
- Unchanged and still out of scope: `decodeFiltersParam` does not validate operators against the union (recorded in `docs/progress.md → Known Issues`).
- No behaviour change: the moved functions are byte-identical and all 26 serializer tests pass unmodified apart from their import path.

- Do **not** change filter behaviour, operators, coercion or URL encoding. If a test's import has to
  change, that is all it should change.
- Known gap, out of scope: `decodeFiltersParam` does not validate operators (recorded in
  `docs/progress.md → Known Issues`). Do not fix it here.
- `conditionToNode`/`buildFilterObject` stay with the editor helpers: they produce the wire payload
  but are consumed only by the URL/serialization path next to the UI. If you judge they belong in
  `types/api.ts`, do not move them — record the observation instead, since the hub must stay
  type-only.
- Keep the hub free of runtime values: types only, no constants or functions.
- Out of scope: backend, `ItemsTable`, relation pickers, docs (`progress.md`, `rules.md`,
  `issues.md` are coordinator-owned).
- Record deviations and remaining gaps in this file's Notes and report back.

### Coordinator verification (2026-12-11)

- `src/types/api.ts` still has **no import statements** and now declares `FilterOperator` (line 242)
  and `FilterLogic` (261) verbatim, wire-format comment intact.
- `lib/api/items.ts` exports only `Item`/`ItemsResponse` + the five fetch/CRUD functions.
- Grep: no non-test file imports a filter symbol from `@/lib/api/items` → the split is complete, with
  no compatibility re-export left behind.
- `filter-model.test.ts` carries **26** filter tests; `items.test.ts` was deleted because it contained
  only that block (no network tests lost).
- Gates re-run: `npm test` **110/110 (13 files)**; `npx tsc --noEmit` exit 0; `npm run build` exit 0
  with **11** routes (agent's "10/10" again excluded `/_not-found`).
