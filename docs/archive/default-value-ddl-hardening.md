# Task: harden the create path against `schema.defaultValue` DDL injection

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** MEDIUM · **Area:** backend · **Created:** 2026-12-11

## Problem / Goal

`DdlService.AddColumnAsync` interpolates the field's default straight into DDL:

```csharp
sql += $" DEFAULT {resolvedDefault}";   // <-- raw, unvalidated
```

`resolvedDefault` is `dto.Schema.DefaultValue` whenever the client sends one, so
`defaultValue = "x'; DROP TABLE ..."` or `"0; CREATE ROLE ..."` reaches
`ExecuteSqlRawAsync` verbatim. The **update** path is already safe: `AlterColumnAsync` routes
through `ToSqlDefault(...)` (expression allowlist `CURRENT_DATE|CURRENT_TIMESTAMP|LOCALTIMESTAMP|
now()|gen_random_uuid()`, everything else `ToSqlLiteral`). Only the create path was left behind
(recorded gap since `docs/archive/schema-fixes.md`).

Goal: route both paths through the same resolver, keep every legitimate default working
(expression, already-quoted literal, plain literal for any column type), and prove it with
integration tests.

## Plan

- [x] Broaden and document the resolver in `DdlService`:
      - allowlisted expression → emitted as-is (unchanged);
      - a **well-formed single SQL literal** (`^'(?:[^']|'')*'$`) → emitted as-is, so the
        internal `''` required-string default keeps working and a client that sends `'abc'`
        gets exactly `abc`;
      - everything else → `ToSqlLiteral(value)` (quote + double internal quotes).
      Do not add bare numbers/booleans to the passthrough set: quoting them (`'0'`, `'false'`)
      is type-safe, because PostgreSQL coerces untyped string literals to the column type.
- [x] Preserve bare `NULL` (case-insensitive) as a passthrough token, otherwise
      `defaultValue: "NULL"` — valid today on the create path — would become the string `"NULL"`
      and fail on date/number columns.
- [x] `AddColumnAsync`: emit `DEFAULT {ToSqlDefault(resolvedDefault)}` — no other change to
      the required/`DefaultDbDefault` resolution logic above it.
- [x] Leave `AlterColumnAsync`, `ResolveRawSqlType`, sanitizer and metadata untouched.
- [x] Integration tests in `backend/tests/DataForge.IntegrationTests/FieldSchemaTests.cs`
      (helpers `TestDatabase.CountAsync/ScalarAsync`, `CreateCollectionIdAsync`,
      `CreateFieldAsync`, `CreateItemAsync` already exist):
      - **create, hostile default** `x'; DROP TABLE "<collection>"; --` → request succeeds,
        table still exists, column has a default whose `column_default` text contains the
        escaped literal (no second statement ran);
      - **patch, hostile default** → same assertions (regression guard for the already-safe path);
      - **INTEGER + `defaultValue = "0"`** → create, then insert one item without that column and
        read it back → `0` (proves the quoted numeric literal is coerced, not rejected);
      - **STRING + `defaultValue = "0"`** → column default applies as text (`'0'`), not an
        integer literal;
      - **expression default** (`CURRENT_DATE`, already used by an existing test) → stored
        unquoted: `column_default` starts with `CURRENT_DATE`, not `'`;
      - **`defaultValue = "NULL"` on a DATE field** → succeeds and stays `NULL` (not the
        string `'NULL'`).
- [x] Verify: `dotnet build DataForge.slnx` (0 errors), `dotnet test
      tests/DataForge.IntegrationTests/DataForge.IntegrationTests.csproj` (11 existing tests
      stay green, expect ~16 total), `dotnet test tests/DataForge.ArchTests/...` (4/4).

## Notes / Findings

- `schema.defaultValue` is documented as raw SQL default (Directus-style), so the behaviour
  stays "expression or literal" — **not** a 400. Only the escaping changes.
- Internal defaults that must keep working: `0` / `false` (`FieldTypeSchema.DefaultDbDefault`),
  `''` (required STRING/TEXT), `CURRENT_DATE`, `gen_random_uuid()`.
- `FieldMeta.DefaultValue` is `HasMaxLength(255)` — no change needed.
- No API/DTO/frontend changes; frontend sends `schema.defaultValue` unchanged.
- Integration DB is `DataForgeDB_Test` (drop/create by the fixture); local Postgres
  `postgres/pass1234`. Do not touch `docs/` (`progress.md`, `rules.md`, `issues.md` are
  coordinator-owned) and do not edit the local `DataForgeDB`.
- Record any deviation or remaining gap in this file's Notes and report it back.

### Deviations

- **`DEFAULT NULL` is recorded by PostgreSQL as an empty `column_default`, not as the text
  `NULL`.** The planned assertion "`column_default` starts with `NULL`" fails against a real
  database: information_schema reports `''` for an explicit `DEFAULT NULL`. The test now asserts
  the observable contract instead — the stored default is never `'NULL'` (the string), and a row
  inserted without the column reads back as JSON `null`. The resolver itself still emits the bare
  `NULL` token as specified.
- **Hostile-default assertion shape.** PostgreSQL echoes the stored literal with its type cast
  (`'x''; DROP TABLE "…"; --'::character varying`). The tests assert `column_default` starts with
  `'` and contains the doubled quote sequence (`x'';`), plus the table still exists — i.e. the
  payload stayed inside one literal and no second statement ran.
- **Test file gained `using System.Text.Json;`** for the `JsonValueKind.Null` assertion.
- `ColumnDefaultAsync` is declared `async Task<string?>` so the non-nullable
  `TestDatabase.ScalarAsync<string>` result does not raise CS8619.

### Remaining gaps (follow-ups, not part of this task)

- `ExecuteSqlRawAsync` still carries pre-existing `EF1002` warnings (interpolated DDL at
  `DdlService` lines ~72, ~360, ~376). Those paths only interpolate sanitizer-validated
  identifiers/types, so they were left untouched as instructed.
- Behaviour is intentionally tighter than before for *non*-quoted literals: `defaultValue: "0"`
  on an INTEGER column used to produce `DEFAULT 0` and now produces `DEFAULT '0'` (Postgres
  coerces, proven by test); a value that previously slipped through as a raw token (e.g.
  `defaultValue: "abc"`) would previously have failed the DDL and now succeeds as text. Directus
  `$NOW`-style helpers are still not translated — only the five allowlisted expressions pass
  through.
- The frontend field forms do not surface this distinction; no changes were needed or made.

### Result

| Item | Detail |
|---|---|
| `backend/src/Modules/DataModel/DataForge.DataModel/DdlService.cs` | +22/−3: `AddColumnAsync` now emits `DEFAULT {ToSqlDefault(resolvedDefault)}`; resolver gained the `SqlDefaultLiteral` (`^'(?:[^']|'')*'$`) and bare `NULL` passthroughs plus documentation. `AlterColumnAsync`, `ResolveRawSqlType`, sanitizer and metadata untouched |
| `backend/tests/DataForge.IntegrationTests/FieldSchemaTests.cs` | +148: 6 new tests (hostile create, hostile patch, INTEGER `"0"` coercion, STRING `"0"` as text, `CURRENT_DATE` unquoted, `"NULL"` stays null) + `ColumnDefaultAsync` helper |
| Integration tests | **17 passed / 0 failed** (11 existing + 6 new) |
| Arch tests | **4 / 4 passed** |
| `dotnet build DataForge.slnx` | **0 errors** (pre-existing warnings only) |

### Coordinator verification (2026-12-11)

- `git diff` = `DdlService.cs` (+24/−3) and `FieldSchemaTests.cs` (+148); nothing else touched.
- **The tests actually catch the bug:** reverting only `DdlService.cs` to the pre-fix version
  and running `--filter FieldSchemaTests` → **2 failed**
  (`Hostile_default_on_create_is_escaped_and_never_executed`,
  `Numeric_looking_default_stays_text_for_string_columns`); restoring the fix → **17/17 green**.
  The other four new cases are guards on the already-safe paths.
- Resolver reads correctly: `NULL` → allowlist → well-formed single literal → `ToSqlLiteral`;
  the literal regex is unambiguous (`[^']` vs `''`), so no backtracking hole.
- `dotnet build DataForge.slnx` → 0 errors; `dotnet test …ArchTests` → 4/4.
- New pre-existing warnings surfaced during the gate and recorded, not fixed:
  **ISS-018** (8× MSB9008: `../../SharedKernel` paths resolve to `src/Modules/SharedKernel`, so the
  direct reference is dropped and the build only works transitively via `*.Contracts`) and
  **ISS-019** (2× NU1903: Npgsql 8.0.2 high-severity advisory, also via
  `Npgsql.EntityFrameworkCore.PostgreSQL` 8.0.2).
