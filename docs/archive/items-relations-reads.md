# Task: Items relation reads behind `IDynamicTableStore` (ISS-004, slice 2 of 3)

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** MEDIUM · **Area:** backend · **Created:** 2026-12-11

## Problem / Goal

Slice 1 pinned the relation contract (`tests/DataForge.IntegrationTests/ItemsRelationsTests.cs`,
8 tests; suite 25/25). Now remove the **8 raw read blocks** from `ItemsService` and express them as
parameterized operations on the room's existing contract, per R-012/R-014.

| Method in `ItemsService` | Today | Needs |
|---|---|---|
| `BatchO2MAsync` (420) | `fk IN (…)` over children | find rows by column in a list, optional column projection |
| `BatchM2MAsync` (472) | junction rows where junction col `IN (…)` | same |
| `LoadRowsByIdsAsync` (635) | `id IN (…)` | same |
| `ResolveO2MIds` (711) | `SELECT id … WHERE fk = v` | select one column by column value |
| `ResolveO2MObjects` (725) | `SELECT * … WHERE fk = v` | rows by column value |
| `ResolveM2MIds` (741) | one junction column by value | select one column by column value |
| `ResolveM2MJunction` (752) | junction rows by value | rows by column value |
| `ResolveRelatedRow` (865) | `SELECT * … WHERE id = v` | one row by column value |

After this slice, `SqlWhere` must be used **only** by the two write sites (`SaveM2mRelations`,
`SaveO2mRelations`) — slice 3 removes it entirely.

## Plan

- [x] Extend `IDynamicTableStore` (`backend/src/Modules/DataModel/DataForge.DataModel.Contracts`)
      with the smallest set the reads need, e.g.:
      ```csharp
      Task<List<Dictionary<string, object?>>> FindManyByColumnAsync(
          string tableName, string column, IReadOnlyCollection<object> values,
          IReadOnlyCollection<string>? columns = null);
      Task<List<Dictionary<string, object?>>> FindManyByColumnAsync(
          string tableName, string column, object value,
          IReadOnlyCollection<string>? columns = null);
      Task<Dictionary<string, object?>> FindOneByColumnAsync(
          string tableName, string column, object value);
      ```
      Keep the doc comment style of the interface ("parameterized, sanitized access only — no
      ad-hoc SQL across the wall").
- [x] Implement them in `QueryBuilderService`: `_sanitizer.Sanitize(...)` for every identifier,
      Dapper **parameters** for every value (build `IN (@p0,@p1,…)` placeholders, as the current
      Items code does — do not use string interpolation for values), reuse `CoerceId` semantics for
      id columns, `ConvertJsonElement` for returned values.
- [x] Rewrite the 8 read sites in `ItemsService` to call `_qb.*`; delete their
      `NpgsqlConnection`/`QueryAsync` blocks and the `_connectionString` usage where it becomes
      unused (it must remain if the two write sites still use it).
- [x] Preserve exact semantics — this is a refactor, not a behaviour change:
      - **no `ORDER BY`** anywhere (tests assert relation arrays as sets; adding order is a change);
      - empty `values` collections short-circuit exactly like today (no `IN ()` syntax error);
      - `columns = null` means `SELECT *`; projection keeps the row keys the callers read
        (`BatchO2MAsync` depth 0 selects only `fk` + `id`);
      - `EnrichFileMetaWithUrl` still runs where it ran before;
      - m2o depth gating and junction expansion stay as pinned by the slice-1 tests.
- [x] Verify: `dotnet build DataForge.slnx` (0 errors), **`dotnet test
      tests/DataForge.IntegrationTests/...` → 25/25** (the 8 relation tests are the gate),
      `dotnet test tests/DataForge.ArchTests/...` → 4/4. The arch walls must still pass — the
      Items room may only reach DataModel through Contracts.
- [x] Report the remaining `new NpgsqlConnection` count in `ItemsService` (expected **2**) and the
      `SqlWhere` call sites (expected **2**, both writes).

## Result

| Item | Result |
|---|---|
| Interface methods added | 3 in `IDynamicTableStore`: `FindManyByColumnAsync` (values collection, optional projection), `FindManyByColumnAsync` (single value, optional projection), `FindOneByColumnAsync` |
| Implementations | 3 in `QueryBuilderService` + 3 private helpers (`BuildProjection`, `CoerceColumnValue`, `ToRow`) |
| Read sites converted | **8 / 8** — BatchO2M, BatchM2M, LoadRowsByIds, ResolveO2MIds, ResolveO2MObjects, ResolveM2MIds, ResolveM2MJunction, ResolveRelatedRow |
| `new NpgsqlConnection` in `ItemsService` | **2** (SaveM2mRelations, SaveO2mRelations) — was 10 |
| `SqlWhere` call sites | **0** — helper deleted (was 5). The 2 write sites already used Dapper parameters, so nothing was left for them to use |
| `BuildIn` helper | deleted (3 call sites, all reads) |
| `ItemsService.cs` | 1139 → 1079 lines; no `SELECT` left in the room |
| Build | `dotnet build DataForge.slnx --no-incremental` → **0 errors**, 15 pre-existing warnings (identical set) |
| Integration tests | **25 / 25 passed** (the 8 relation tests are the gate) |
| Arch tests | **4 / 4 passed** (Items still reaches DataModel only through Contracts) |

## Notes / Findings

- Slice-1 findings that constrain this work: junction rows carry `{parent}_id` **and**
  `{related}_id`; m2m depth 1 returns **junction rows**, not related rows; o2m depth 0 returns flat
  ids; arrays are unordered.
- Do not "improve" while moving: no cancellation tokens, no caching, no ordering, no transaction
  changes. Those would be separate tasks.
- `QueryBuilderService` already owns `InsertOneAsync`/`UpdateOneAsync`/`Delete*`; keep the new
  methods in the same file and the same Dapper style.
- Out of scope: the 2 write sites (slice 3), `FilterSqlGenerator`, DDL, DTOs, frontend, docs.
- Do not edit `docs/progress.md`, `docs/rules.md` or `docs/issues.md`. Fixture uses
  `DataForgeDB_Test`; never touch `DataForgeDB`.
- Record deviations, any call-site whose semantics could not be preserved, and remaining gaps in
  this file's Notes and report back.

### Slice-2 notes (2026-12-11)

**Deviations**

- `FindOneByColumnAsync` returns `Dictionary<string, object?>?` (nullable) rather than the plain
  `Dictionary` in the sketch: `ResolveRelatedRow` must keep returning `null` when the FK points at
  a missing row, and the interface should say so.
- Identifiers are now **sanitized** (`_sanitizer.Sanitize`) instead of only quote-escaped. The same
  sanitizer already gates every name at DDL time (`CreateTableAsync`, `CreateJunctionTableAsync`,
  `AddColumnAsync`), so no existing table/column can fail it — behaviour is unchanged for real
  names; a malformed one now fails as `ArgumentException` (500) instead of a raw Postgres error
  (also 500 before).
- `SqlWhere` / `BuildIn` were deleted outright instead of leaving `SqlWhere` alive for slice 3:
  the two write sites (`SaveM2mRelations`, `SaveO2mRelations`) already parameterize everything and
  never called `SqlWhere`. Expected "2 SqlWhere call sites" turned out to be 0 both before and
  after this slice. Slice 3 therefore only removes the `url` enrichment, not `SqlWhere`.

**Equivalence arguments**

- No `ORDER BY` was added anywhere; the single-value `=` and list `IN (@p0,@p1,…)` forms return
  rows in whatever order Postgres produces, exactly as the deleted SQL did.
- Empty collections short-circuit in both layers (`keyMap.Count == 0` at the call site and
  `values.Count == 0` in the store), so no `IN ()` can be emitted.
- `columns == null` → `SELECT *`; the only projection is BatchO2M depth 0 (`fk`, `id`), matching
  the old `SELECT "fk", id`.
- Values now travel as typed Dapper parameters instead of id literals. Every value reaching the
  store is already an `int` / `long` / `Guid` / `string` read from Npgsql (or `ParseRowId`/`CoerceId`
  output), so the parameter type matches the column type. String values on an `id` column go
  through the same `CoerceId` as `FindOneAsync`/`UpdateOneAsync`/`Delete*`; non-id columns pass
  strings through untouched.
- `EnrichFileMetaWithUrl` still runs at the same four places (BatchO2M depth≥1, LoadRowsByIds,
  ResolveO2MObjects, ResolveRelatedRow), before the optional field filter in the last two.
- Depth gating (`ParseDepthConfig`, m2o flatness, m2m junction expansion) was not touched.

**Remaining gaps (deliberately out of scope)**

- The store still opens one connection per call; find-many relation reads are N queries per
  collection, not pooled/batched at the connection level. Slice 3 (url removal) does not cover
  this — it would need its own task.
- `FilterSqlGenerator` still reaches SQL through its own path — untouched here.
- No test asserts the new store methods directly (SQL-shape / parameter-count); coverage is through
  the 25 HTTP-level integration tests.
- Relationally unordered arrays remain unordered by contract (`docs/api-formats.md`) — do not add
  ordering without a decision.

### Coordinator verification (2026-12-11)

- Diff = 3 files: contract (+25), `QueryBuilderService` (+77), `ItemsService` (−91/+32).
- `ItemsService`: **2** `new NpgsqlConnection` left (both writes), **0** `SqlWhere`/`BuildIn`/SQL
  strings; `SqlWhere`/`BuildIn` were dead after the read swap, so deleting them was correct.
- Semantics preserved: batch projection (`fk`,`id`) at depth 0, `SELECT *` otherwise, empty-list
  short-circuit, `EnrichFileMetaWithUrl` at the same four points, depth gating untouched, no
  `ORDER BY` added, nullable `FindOneByColumnAsync` keeps `ResolveRelatedRow` returning null for a
  dangling FK.
- Independent gates: build 0 errors / 15 pre-existing warnings; integration **25/25**; arch **4/4**.
- Nuance for slice 3: the writes never used `SqlWhere` (they were already Dapper-parameterized), so
  the remaining read-path helper removal is complete — slice 3 is the two write blocks + dropping
  `_connectionString`.
