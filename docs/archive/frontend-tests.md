# Task: frontend unit-test foundation (Vitest + RTL)

> **Status:** ✅ COMPLETED 2026-12-10 · **Priority:** MEDIUM · **Area:** frontend · **Created:** 2026-12-10

## Problem / Goal

The backend now has an integration suite + CI (`docs/archive/test-foundation.md`), but the
frontend still has **zero automated tests** (`docs/progress.md → Known Issues`). The riskiest
frontend logic is pure and cheap to test: the filter serializer (just shipped) and the item
create/update payload builder. Goal: a Vitest setup that runs without a browser, plus tests
that lock in those two contracts.

## Plan

- [x] Add dev dependencies: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `vite-tsconfig-paths`.
- [x] Add `vitest.config.ts` (jsdom, `@` → `./src` alias, setup file) and `src/test/setup.ts`.
- [x] Add scripts: `"test": "vitest run"`, `"test:watch": "vitest"` (keep `npm run lint` out of it — it is unconfigured).
- [x] `src/lib/api/items.test.ts` — filter serializer contract:
  - condition → single explicit-JSON object (`_eq`, `_contains`, `_null`, no value)
  - `_in` / `_nin` / `_between` produce arrays
  - relation paths (`_some` / `_none`) and `_count`
  - AND/OR grouping (`_and` / `_or` arrays)
  - `encodeFiltersParam` ⇄ `decodeFiltersParam` round-trip; malformed input → null
  - `isConditionComplete` gating (empty value, no-arg operators)
- [x] Extract the payload coercion in `useItemForm.handleSave` into a pure exported helper
      (`buildItemPayload(fields, values, filesFieldData)`) and test it: number `""` → `null`,
      `Number(value)` coercion, `NaN` → `null`, boolean `"true"`/`1` → `true`, file arrays → ids,
      unknown keys dropped. No behaviour change.
- [x] `field-options.ts` tests: operator sets per type/special (string vs number/date vs boolean vs
      uuid vs relation), and that `ALIAS` fields are never offered.
- [x] Verify: `npm test`, `npx tsc --noEmit`, `npm run build` all clean.
- [x] Update task file; do **not** edit `docs/progress.md` (parallel agent owns it).

## Files

| File | Change |
|---|---|
| `frontend/package.json` | dev deps (`vitest`, `jsdom`, RTL, `@testing-library/dom`, `vite-tsconfig-paths`) + `test` / `test:watch` scripts |
| `frontend/vitest.config.ts` | **new** — jsdom, automatic JSX transform, tsconfig paths, setup file |
| `frontend/src/test/setup.ts` | **new** — `@testing-library/jest-dom/vitest` + RTL cleanup |
| `frontend/src/test/fixtures.ts` | **new** — `FieldResponse` / `RelationResponse` factories |
| `frontend/src/test/foundation.test.tsx` | **new** — one RTL/jsdom smoke test |
| `frontend/src/lib/api/items.test.ts` | **new** — 26 serializer / gating / URL round-trip tests |
| `frontend/src/features/items/components/ItemForm/itemPayload.ts` | **new** — `buildItemPayload` extracted verbatim from `handleSave` |
| `frontend/src/features/items/components/ItemForm/itemPayload.test.ts` | **new** — 12 payload coercion tests |
| `frontend/src/features/items/components/filters/field-options.test.ts` | **new** — 12 option/operator tests |
| `frontend/src/features/items/components/ItemForm/useItemForm.ts` | `handleSave` now calls `buildItemPayload(fields, values, filesFieldData)` (identical behaviour) |

## Result (2026-12-10)

Vitest + React Testing Library run headlessly in jsdom with the `@/` alias resolved from
`tsconfig.json`; no API, database, or dev server is involved (`items.test.ts` mocks the axios
client module, and no test performs I/O).

### Commands

| Command | Result |
|---|---|
| `npm test` (`vitest run`) | **4 files, 51 tests passed**, ~2 s |
| `npx tsc --noEmit` | clean (exit 0) |
| `npm run build` | compiled successfully, 10/10 static pages, exit 0 |

`npm run lint` was not used (unconfigured).

### Coverage

| Area | Tests | Locked-in contract |
|---|---|---|
| Filter serializer | 26 | one explicit-JSON output string; number/string coercion; `_in`/`_nin` split-trim-coerce; `_between` two-element array; `_some`/`_none`; `_count`; `_and`/`_or` wrapping (single condition never wrapped); empty/incomplete groups → null/undefined; `isConditionComplete` gating; URL encode/decode round-trip without ids; malformed/partial URL payloads → null or dropped entries; optional-field normalization |
| Item payload | 12 | `""`/`null`/`undefined` → `null`; `Number` coercion (`"1.5"` → `1.5`); `NaN` → `null`; boolean `true`/`"true"`/`1` → `true`, everything else `false`; unknown keys dropped; file selections → id arrays; stale file values overridden |
| Field options | 12 | option order and keys (columns, relation paths, counts); `ALIAS` never offered as a column; value kinds per SQL type; `_count` only for o2m/m2m; system fields of related collections not expanded; m2o without a relation row falls back to columns only; operator sets per kind/value type |
| Foundation | 1 | React renders in jsdom and jest-dom matchers apply |

## Notes / Findings

- **Vitest is pinned to 3.x.** Vitest 5 peer-requires `@types/node >= 22`, while the project
  pins `@types/node ^20`; bumping the project's Node types was out of scope, so the compatible
  3.2 line was installed instead (`@testing-library/jest-dom` pinned to 6 for the same reason).
- **`@testing-library/dom` installed explicitly** — it is a required peer of RTL 16 that npm
  does not auto-install in this setup.
- **`esbuild: { jsx: "automatic" }`** is set in `vitest.config.ts`: Next's `tsconfig` keeps
  `jsx: preserve`, so without it `.tsx` tests fail with `React is not defined`.
- **`buildItemPayload` is a verbatim extraction** of the old inline `handleSave` loop, including
  its quirks (see gaps). Only the call site changed.
- **`filesFieldData` keys are still copied blindly** by `buildItemPayload` (as before), so a
  stale file-map entry not present in the collection's fields would still reach the payload.
- **`NUMBER_TYPES` mismatch (pre-existing):** `src/shared/constants/fieldTypes.ts` treats only
  `INTEGER/BIGINT/FLOAT/DECIMAL` as numbers, while `field-options.ts` also classifies
  `SMALLINT/DOUBLE/NUMERIC` as numeric. Item payloads for those extra types would be sent as
  strings. Not fixed — behaviour unchanged by this task; recorded here for a follow-up.
- **`decodeFiltersParam` accepts any string as an operator** (casts to `FilterOperator` without
  validating the union). A hand-edited `?filters=` could therefore forward an unknown operator
  to the API (→ 400). The UI itself only produces known operators. Not fixed.
- **No-value operators keep whatever value is in the condition object**; the backend ignores it
  and the filter bar sends `""`. Tests document the `""` path.
- No runtime UI, filters page, backend, `docs/progress.md`, or `docs/rules.md` changes were made.
