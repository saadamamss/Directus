# Task: make `src/types/api.ts` the single DTO mirror (ISS-012)

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** LOW · **Area:** frontend · **Created:** 2026-12-11

## Problem / Goal

R-021 says every backend DTO is mirrored in `src/types/api.ts`. In practice `types/api.ts`
(57 lines) only holds the collection payloads, `Item` and an **unused** `PaginatedResult<T>`;
every other DTO lives next to its API module, and two shapes are duplicated:

| DTO | Lives in | Duplicate / drift |
|---|---|---|
| `Item` | `types/api.ts` **and** `lib/api/items.ts` | identical copy |
| item list response | `lib/api/items.ts` `ItemsResponse` = `{items,total,totalPages}` | backend really returns `PaginatedResult<T>` (`items,total,page,limit,totalPages,hasNext,hasPrev`) — `types/api.ts` already mirrors it but nothing uses it |
| `CollectionResponse` | `types/api.ts` (imports `FieldResponse` from `lib/api/fields`) | the mirror file depends on a module — inverted for a type hub |

Goal: one home for wire DTOs, no duplicated shapes, and `types/api.ts` importing nothing from
`lib/api/*` — without a mass rewrite of 100+ import sites.

## Plan

- [x] Move the DTO declarations into `src/types/api.ts`:
      `FieldMeta`, `FieldSchema`, `FieldResponse`, `FieldMetaPayload`, `FieldSchemaPayload`,
      `ReorderFieldDto`, `RelationDto`, `CreateFieldPayload`, `UpdateFieldPayload` (from `fields.ts`);
      `RelationMeta`, `RelationSchema`, `RelationResponse` (from `relations.ts`);
      `FolderMeta` (`folders.ts`), `FileInfo` (`upload.ts`), `User`, `UpdateUserPayload`
      (`users.ts`), `LoginPayload` (`auth.ts`), `FieldType` (`help.ts`).
      Keep the existing collection payloads and `Item`/`PaginatedResult` where they are.
- [x] In each `lib/api/*.ts`, replace the local `export interface X { … }` with
      ```ts
      import type { X } from "@/types/api";
      export type { X };
      ```
      so every existing `import type { X } from "@/lib/api/…"` keeps working — no call-site churn.
      Declarations stay byte-identical (same field names/optionality) except where noted below.
- [x] De-duplicate `Item`: `items.ts` re-exports the `types/api` one; delete its local copy.
      Replace `ItemsResponse` with `PaginatedResult<Item>` from `types/api` (keep an
      `export type ItemsResponse = PaginatedResult<Item>` alias so the two existing consumers
      don't change). Adding `page`/`limit`/`hasNext`/`hasPrev` is contract-correct — the backend
      returns them.
- [x] `types/api.ts` must no longer import from `@/lib/api/*` (drop the `FieldResponse` import).
- [x] Verify: `npx tsc --noEmit`, `npm test` (**104 tests stay green**), `npm run build`.
      Types only — no runtime code, no behaviour change.
- [x] If `tsc` exposes a real contract drift while moving a DTO (a field the UI reads but the type
      lacks, or vice versa), **record it in Notes** — do not change runtime behaviour to make the
      type fit.

## Notes / Findings

- **Zero runtime changes.** Every `lib/api/*.ts` edit is a type import + type re-export block above
  the existing functions; request/response code, hooks, components and tests are untouched.
  `Item`/`ItemsResponse` in `items.ts` became pure type aliases (no interface, no runtime emit).
- **Re-export pattern** (per module, `isolatedModules`-safe `export type { … }`, grouped into one
  block): `fields.ts` (9 types), `relations.ts` (3), `folders.ts` (1), `upload.ts` (1),
  `users.ts` (2), `auth.ts` (1), `help.ts` (1). Call sites still import from `@/lib/api/…`, so no
  import churn: `grep -rn "@/lib/api" src/types/` only hits a comment.
- **`types/api.ts` is the bottom of the type graph** — it has no `import` statements at all now;
  the old `import type { FieldResponse } from "@/lib/api/fields"` is gone.
- **No contract drift found.** `tsc` accepted every moved declaration verbatim, so nothing had to
  be recorded against a runtime contract. `ItemsResponse` is now genuinely wider
  (`page`/`limit`/`hasNext`/`hasPrev` added) and its two consumers
  (`lib/query/hooks/items.ts`, `features/items/components/ItemsTable/useItemsTable.ts`) only read
  `items`/`total`/`totalPages`, so the widening is purely additive.
- Verification that the move is singular: no `export interface` for any of the 15 moved DTOs
  survives outside `src/types/api.ts`.
- **Deliberately out of scope (follow-up gap):** the filter model in `lib/api/items.ts`
  (`FilterOperator`, `FilterLogic`, `FilterValueKind`, `FilterConditionKind`, `FilterCondition`,
  `FilterGroup`, plus `NO_VALUE_OPERATORS`/`ARRAY_OPERATORS`/`EMPTY_FILTER_GROUP` and the
  serialize/parse helpers). It mixes the wire format with editor state and mirrors no C# type
  one-to-one, so it stays next to its serializer. Promoting it would need a separate task.
- Not renamed to C# casing — the mirror stays the JSON contract (camelCase, `filename_disk` as the
  backend emits it).
- `npm run lint` is unconfigured — verification is `npm test` + `npx tsc --noEmit` + `npm run build`.
- Did not touch backend, `docs/progress.md`, `docs/rules.md`, `docs/issues.md`, features,
  components or query hooks.

## Deviations

- None functional. Declarations were regrouped into labelled sections in the new hub
  (collections → fields → relations → folders → files → users → auth → help → items) and the
  re-exports are grouped per module rather than one `import`/`export` pair per type — same
  semantics, fewer lines. Bodies are field-for-field identical.

## Result

| DTO group | From → To | Source module (re-export kept) |
|---|---|---|
| `FieldMeta`, `FieldSchema`, `FieldResponse`, `FieldMetaPayload`, `FieldSchemaPayload`, `ReorderFieldDto`, `RelationDto`, `CreateFieldPayload`, `UpdateFieldPayload` | `lib/api/fields.ts` → `types/api.ts` | `@/lib/api/fields` (9 types) |
| `RelationMeta`, `RelationSchema`, `RelationResponse` | `lib/api/relations.ts` → `types/api.ts` | `@/lib/api/relations` (3) |
| `FolderMeta` | `lib/api/folders.ts` → `types/api.ts` | `@/lib/api/folders` (1) |
| `FileInfo` | `lib/api/upload.ts` → `types/api.ts` | `@/lib/api/upload` (1) |
| `User`, `UpdateUserPayload` | `lib/api/users.ts` → `types/api.ts` | `@/lib/api/users` (2) |
| `LoginPayload` | `lib/api/auth.ts` → `types/api.ts` | `@/lib/api/auth` (1) |
| `FieldType` | `lib/api/help.ts` → `types/api.ts` | `@/lib/api/help` (1) |
| `Item` (duplicate deleted), `ItemsResponse` → `PaginatedResult<Item>` alias | `lib/api/items.ts` → `types/api.ts` | `@/lib/api/items` |

- `src/types/api.ts`: 57 → 250 lines, 15 moved DTOs + the 8 collection/item types that were
  already there, **zero imports**.
- Re-export pattern: `import type { … } from "@/types/api";` + `export type { … };` in each module.

| Gate | Command | Result |
|---|---|---|
| Types | `npx tsc --noEmit` | exit 0, no diagnostics |
| Tests | `npm test` | **104 passed (104)**, 11 files, 0 failed |
| Build | `npm run build` | success, 11 routes compiled |

## Remaining gaps

- ISS-012 is closed for the wire DTOs; the filter model is the one documented exception (see Notes).

### Coordinator verification (2026-12-11)

- `src/types/api.ts` is 250 lines, **no import statements** (the hub is the bottom of the type
  graph) and declares all 25 DTOs; a field-by-field scan of the moved bodies found no drift.
- No `export interface/type` for any moved DTO survives outside the hub (checked all 18 names).
- `lib/api/*` use the `import type` + `export type { … }` pattern, so no call site changed;
  `items.ts` re-exports `Item` and aliases `ItemsResponse = PaginatedResult<Item>`
  (additive: `page`/`limit`/`hasNext`/`hasPrev` now typed, both consumers read only
  `items`/`total`/`totalPages`).
- `npx tsc --noEmit` → exit 0, empty output; `npm test` → **104/104**; `npm run build` exit 0.
  (One tsc run mid-build printed a `.next/types` note — re-run after the build was clean, so it
  was a generated-types race, not a project error.)
