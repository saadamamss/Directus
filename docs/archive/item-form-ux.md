# Task: item form UX + payload hardening

> **Status:** ✅ COMPLETED 2026-12-10 · **Priority:** HIGH · **Area:** frontend · **Created:** 2026-12-10

## Problem / Goal

The create/edit item form can lose work silently and gives weak feedback on invalid input:
there is no unsaved-changes guard, required fields are only marked with `*` (submit is not
gated), and a backend `400` (`Field "<label>" is required`) only shows a toast with no
field-level hint. Two payload gaps were recorded by the test-foundation task: `NUMBER_TYPES`
disagrees with `field-options`, and `filesFieldData` keys are copied blindly.

Goal: prevent accidental data loss, validate before submit, surface errors next to the field,
and close the two payload gaps — without changing the form's visual language.

## Plan

- [x] New `src/features/items/components/ItemForm/validation.ts`:
      - `findMissingRequired(fields, values, filesFieldData)` mirroring the backend rule
        (`field.required && !field.meta.isSystem && special not in {o2m, m2m, files}`;
        empty string / `null` / `undefined` / empty file array count as missing).
      - `isFormDirty(initial, values, filesFieldData)` (value + file-id comparison, order-insensitive).
      - `mapApiFieldError(message, fields)` → `{ field?, message }` by matching the backend
        `Field "<label>"` pattern (fall back to a form-level message).
- [x] Wire into `useItemForm.ts`:
      - `handleSave` validates first; on failure set an `errors` map, focus/scroll the first
        invalid field, toast "Fix the highlighted fields", and **do not** call the mutation.
      - Clear a field's error when its value changes.
      - On mutation error, map `Field "<label>"` to that field's inline error; keep the toast
        for anything unmapped.
- [x] Unsaved-changes guard: `beforeunload` while dirty and not saved, and a `confirm()` on
      the back arrow / delete button (the components already call `window.history.back()`
      and `handleDelete`). Suppress the guard after a successful save/delete.
- [x] Render the inline error in `ItemFormField` (red text + `aria-invalid` border) without
      moving each field component; pass `error?: string` through the existing props.
- [x] Payload fixes in `itemPayload.ts`:
      - include `SMALLINT` / `DOUBLE` / `NUMERIC` as numbers (align with
        `filters/field-options.ts` and `shared/constants/fieldTypes.ts` — pick one source of
        truth, do not duplicate the set again);
      - skip `filesFieldData` keys that are not fields of the collection.
- [x] Tests (Vitest, no API/server): `validation.test.ts` (required rules incl. skipped
      specials, empty string/number 0/`false` are valid, dirty check, error mapping) and
      extend `itemPayload.test.ts` (new numeric types coerced, unknown file keys dropped).
      Keep the existing 51 tests green.
- [x] Verify: `npm test`, `npx tsc --noEmit`, `npm run build`; manual check on
      `next dev -p 3001` — **not run**, see Notes.

## Result

**Status:** ✅ COMPLETED 2026-12-10

| File | Change |
|---|---|
| `frontend/src/shared/constants/fieldTypes.ts` | `NUMBER_TYPES` now the single numeric source of truth: `INTEGER, BIGINT, SMALLINT, FLOAT, DOUBLE, DECIMAL, NUMERIC` |
| `frontend/src/features/items/components/ItemForm/validation.ts` | **new** — `findMissingRequired`, `isFormDirty`, `mapApiFieldError`, `REQUIRED_FIELD_MESSAGE` |
| `frontend/src/features/items/components/ItemForm/validation.test.ts` | **new** — 23 tests |
| `frontend/src/features/items/components/ItemForm/useItemForm.ts` | baseline snapshot, `errors` map, submit gating + focus/scroll, API 400 → inline error, `beforeunload` guard, `handleBack`, `clearFieldError` |
| `frontend/src/features/items/components/ItemForm/ItemFormField.tsx` | optional `error?: string`; renders red message (`role="alert"`, `aria-describedby`) and `aria-invalid` group; numeric branch reads `NUMBER_TYPES` |
| `frontend/src/features/items/components/ItemForm/index.tsx` | `data-field` hooks, `handleBack`, clears a field error on change/remove, passes/paints `error`, files fields show errors too |
| `frontend/src/features/items/components/ItemForm/itemPayload.ts` | drops `filesFieldData` keys that are not collection fields (numeric set inherited) |
| `frontend/src/features/items/components/ItemForm/itemPayload.test.ts` | +3 tests (SMALLINT/DOUBLE/NUMERIC, empty numeric input, unknown file key) |
| `frontend/src/features/items/components/filters/field-options.ts` | numeric `TYPE_KIND` entries derived from shared `NUMBER_TYPES` |

**Commands (from `frontend/`):**

| Command | Result |
|---|---|
| `npm test` | ✅ 5 files / **77 tests passed** (~1.7 s, headless, no API/server) |
| `npx tsc --noEmit` | ✅ exit 0 |
| `npm run build` | ✅ compiled, 10/10 pages, exit 0 |

Test breakdown: `items.test.ts` 26 (unchanged) · `validation.test.ts` 23 (new) ·
`itemPayload.test.ts` 15 (12 + 3) · `field-options.test.ts` 12 (unchanged) · `foundation.test.tsx` 1.

No backend, `docs/progress.md`, `docs/rules.md`, filters page or unrelated UI changed.

## Notes / Findings

- Backend contract (verified 2026-12-10): `GlobalExceptionFilter` returns
  `{success:false, message, code:"VALIDATION_ERROR"}` and `client.ts` already copies
  `message` onto the error, so no API-layer change is needed.
- Required fields are skipped server-side for `o2m`, `m2m`, `files`; `image`/`file`/`m2o`
  are validated. Mirror that exactly, or the client will block valid saves.
- `files`/`filesFieldData` values are `FileInfo[]`; compare by id sets, not array identity.
- `NUMBER_TYPES` lives in `src/shared/constants/fieldTypes.ts` and is also used for form
  defaults; `field-options.ts` has its own type→kind map. Consolidate carefully — the
  constants file is the natural home.
- Do **not** edit `docs/progress.md` / `docs/rules.md`; the coordinator owns memory.
  Do not touch `docs/`, `backend/`, the filters page, or unrelated UI. Use port 3001 for a
  dev server; never kill the `:3000` server. `npm run lint` is unconfigured — use `tsc` +
  `npm test` + `npm run build`.
- Record any gap you deliberately leave in this file's Notes and report it back.

### Gaps recorded (not fixed)

- **Client is stricter than the API**: the backend only rejects `null`/absent values
  (`ItemsService` `value == null`); the form also blocks `""`, whitespace-only text and empty
  arrays. Intentional per the brief — replacing a value with a blank string is now a client
  error instead of a saved empty string.
- **`aria-invalid` sits on the field group wrapper**, not on the inner `<input>`: the field
  renderers own their inputs and were deliberately left untouched (they already have no
  `htmlFor` label association). The error is announced via `role="alert"` +
  `aria-describedby`.
- **Readonly fields skip the inline error** (the readonly branch returns before the error
  wrapper). A required readonly field would block submit with only the toast and the
  scroll/focus highlight.
- **Hook wiring is not unit-tested**: `beforeunload`, `confirm()` back-guard and the
  mutation-error mapping are exercised only through the pure helpers (`validation.ts`);
  there is no React Query / router test harness in this repo.
- **Manual browser pass not performed** (`next dev -p 3001`): no browser is available in this
  environment, so the visual red-text/scroll behaviour was verified by reading the code and by
  the unit tests, not by clicking through the form.
- **Delete keeps its existing `Delete this item?` confirm** — no extra discard prompt, since
  the destructive confirm already covers the unsaved-changes case.
- **`itemPayload` / `NUMBER_TYPES` still keyed by raw `field.type`**; a lowercase custom
  `schema.dbType` (e.g. `numeric(10,2)`) maps to `StringField` in `ItemFormField` because
  `field.type` there is the logical type — unchanged behaviour.

### Coordinator verification (2026-12-10)

- Reviewed `validation.ts`, `useItemForm.ts`, `ItemFormField.tsx`, `index.tsx`, `itemPayload.ts`,
  `fieldTypes.ts`, `field-options.ts`: wiring matches the plan; files branch renders its own error
  (no duplicate), scalar fields get the `error` prop, numeric renderer now uses `NUMBER_TYPES`.
- `npm test` → **5 files / 77 tests passed**; `npx tsc --noEmit` → clean; `npm run build` →
  compiled, 10/10 pages.
- Additional gap recorded: **in-app navigation is not guarded**. Next App Router client-side
  route changes do not fire `beforeunload`, so clicking a sidebar link still discards changes;
  only the back arrow, delete confirm and tab close/reload are covered.
