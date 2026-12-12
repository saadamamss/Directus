# Task: Items relation writes behind `IDynamicTableStore` (ISS-004, slice 3 of 3)

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** MEDIUM · **Area:** backend · **Created:** 2026-12-11

## Problem / Goal

Slice 2 removed every raw **read** from `ItemsService` (10 → 2 connections, 1079 lines). The last
two blocks are the relation **writes**, and moving them finishes R-014 for the room: after this,
`ItemsService` contains **no SQL string, no `NpgsqlConnection`, no `_connectionString`**.

| Method | Today | Needs |
|---|---|---|
| `SaveM2mRelations` (≈947–980) | `DELETE` owner's junction rows, then one `INSERT` per related id | replace-junction operation |
| `SaveO2mRelations` (≈987–1030) | `UPDATE … SET fk=NULL WHERE fk=@owner AND id NOT IN (…)`, then `SET fk=@owner` per id | clear-except + set-column-for-ids |

## Plan — finish the store contract

- [x] Add to `IDynamicTableStore` (`DataModel.Contracts`), with the same documented,
      parameterized/sanitized style as slice 2:
      ```csharp
      Task ReplaceJunctionsAsync(string junctionTable, string ownerColumn, object ownerId,
                                 string relatedColumn, IReadOnlyCollection<object> relatedIds);

      Task ClearColumnExceptAsync(string tableName, string column, object ownerId,
                                  IReadOnlyCollection<object> keepIds);

      Task SetColumnForRowsAsync(string tableName, string column, object value,
                                 IReadOnlyCollection<object> ids);
      ```
- [x] Implement in `QueryBuilderService`: sanitize identifiers, Dapper parameters only,
      `CoerceColumnValue` for the `id` column, no `ORDER BY`, empty `keepIds` → clear all for the
      owner (matches today), empty `ids` → no-op.
- [x] Rewrite `SaveM2mRelations` / `SaveO2mRelations` to call them. Keep the
      `Dictionary`/`JsonElement`/string payload parsing exactly where it is; only the SQL moves.
- [x] Delete `_connectionString`, the `IConfiguration` constructor dependency **if it becomes
      unused**, and the `using Dapper;` / `using Npgsql;` lines from `ItemsService`. Target:
      `grep -n "Npgsql\|Dapper\|_connectionString\|SELECT\|INSERT\|UPDATE\|DELETE" ItemsService.cs`
      → **no hits**.
- [x] Add one characterization test in `ItemsRelationsTests.cs`:
      **o2m detach is owner-scoped** — two parents with their own children; updating parent A's
      `children` must not null parent B's children. (Today's `WHERE fk = @owner` guarantees it;
      the new `ClearColumnExceptAsync` must keep it.)
- [x] Verify: `dotnet build DataForge.slnx` (0 errors, same 15 pre-existing warnings),
      **`dotnet test tests/DataForge.IntegrationTests/...` → 26/26** (25 + the scoping test),
      `dotnet test tests/DataForge.ArchTests/...` → 4/4.
- [x] Update ISS-004 in your report: the room's SQL count before/after and the fact that the wall
      contract grew by 3 write methods.

## Result

| Item | Result |
|---|---|
| Interface methods added | **3** in `IDynamicTableStore`: `ReplaceJunctionsAsync`, `ClearColumnExceptAsync`, `SetColumnForRowsAsync` (contract 9 → 12 methods) |
| Implementations | **3** in `QueryBuilderService` (+87 lines, 299 → 385); no new private helpers needed — they reuse `CoerceColumnValue` |
| Write sites converted | **2 / 2** — `SaveM2mRelations`, `SaveO2mRelations` |
| `new NpgsqlConnection` in `ItemsService` | **2 → 0** |
| SQL statements in `ItemsService` | **5 → 0** (junction `DELETE`, junction `INSERT`, clear-except `UPDATE`, clear-all `UPDATE`, set-FK `UPDATE`) |
| `using Dapper;` / `using Npgsql;` | **2 → 0** |
| `_connectionString` / `IConfiguration` | both removed (ctor is now `IDynamicTableStore`, `IDataModelReader`, `IFileUrlBuilder`) |
| Target grep (`Npgsql\|Dapper\|_connectionString\|SELECT\|INSERT\|UPDATE\|DELETE`) | **no hits** (exit 1) |
| `ItemsService.cs` | 1080 → **1034** lines |
| Build | `dotnet build DataForge.slnx --no-incremental` → **0 errors**, **15** pre-existing warnings (same set) |
| Integration tests | **26 / 26 passed** (25 + `O2m_detach_only_clears_children_of_the_saved_parent`) |
| Arch tests | **4 / 4 passed** (Items still reaches DataModel only through Contracts) |
| New test proven meaningful | removing `AND "{column}" = @OwnerId` from `ClearColumnExceptAsync` makes the new test **red** (parent B's children get nulled); restored and re-verified |

## Notes / Findings

- **Do not add transactions in this slice.** Today the m2m replace is `DELETE` + N `INSERT`s on one
  connection with no transaction, so a mid-flight failure leaves a partial junction. That is a
  real, pre-existing gap — record it in Notes and leave it for a dedicated task (atomicity changes
  deserve their own test story); do not smuggle it in as "cleanup".
- Preserve today's payload parsing and order of operations: m2m delete-then-insert; o2m
  clear-except then set. Do not dedupe `relatedIds`, do not validate ids, do not change what
  happens when the m2m field is absent from the body (no-op).
- `CoerceId(itemId)` today converts the string id; keep that coercion for the owner id and for
  related ids exactly as the current code does.
- Out of scope: `FilterSqlGenerator`, DDL, DTOs, `_qb.FindMany*`, frontend, docs
  (`progress.md`, `rules.md`, `issues.md` are coordinator-owned).
- Fixture uses `DataForgeDB_Test`; never touch `DataForgeDB`.
- Record deviations and the atomicity gap in this file's Notes and report back.

### Slice-3 notes (2026-12-11)

**Deviations**

- `IdentifierSanitizerService` also became unused (it existed only to build SQL identifiers), so it
  was dropped from the constructor together with `_connectionString` and `IConfiguration` — same
  rule the brief applies to `IConfiguration`. The class itself is untouched and still used by the
  DataModel room; DI registration is unchanged.
- **Connection scope narrowed from per-call to per-field.** Both `Save*` methods used to open one
  connection for the whole body (all m2m/o2m fields); each store call now opens its own. For a
  single junction the `DELETE` + `INSERT`s still share one connection, so the partial-junction
  window is exactly as before; only the sharing *across different relation fields* is gone.
- `SetColumnForRowsAsync` issues **one** `UPDATE … WHERE "id" IN (@i0,…)` instead of N single-row
  `UPDATE`s. Same rows, same value, no ordering dependency; duplicate ids collapse harmlessly (the
  old repeated update was idempotent too).
- `ClearColumnExceptAsync` keeps today's two-branch shape (empty `keepIds` → clear-all) inside the
  store rather than at the call site — the emitted SQL is identical to the deleted code.
- `CoerceId` stays at the call site exactly as before (owner id and every related id); the store
  additionally applies `CoerceColumnValue`, which only coerces strings on an `id` column, matching
  the slice-2 read methods.
- The `tableName` parameter on both `Save*` methods is still unused (it was unused before — the
  junction/child table comes from the relation metadata). Left alone to keep the diff minimal.

**Equivalence arguments**

- m2m: `DELETE FROM j WHERE owner = @owner` then one `INSERT` per id — same statements, same order,
  same coercion, same "empty list ⇒ delete only" outcome.
- o2m: clear-except (`WHERE fk = @owner AND id NOT IN (…)`) then set — same predicates; the set
  step is a single `IN` update instead of N `=` updates, which touches the same rows.
- No `ORDER BY` was added anywhere; no validation, dedupe, or cancellation was introduced.
- Payload parsing (`string` / `JsonElement` array / anything else → empty) is byte-identical and
  still runs before the store call; an absent field still skips via the `TryGetValue` guard.

**Remaining gap — atomicity (dedicated follow-up, not this slice)**

- `ReplaceJunctionsAsync` is `DELETE` + N `INSERT`s with **no transaction**. A failure mid-flight
  leaves the owner with a partial junction (or none at all if the first insert fails).
- The o2m pair (`ClearColumnExceptAsync` + `SetColumnForRowsAsync`) is likewise two statements with
  no transaction: a failure between them leaves children detached but not re-attached.
- Both now live behind the wall, so a transaction can be added inside the store without touching
  the Items room — but that changes failure semantics and needs its own tests (partial failure,
  concurrent saves), so it stays out of scope here.

### Coordinator verification (2026-12-11)

- Diff = 4 files (+189/−53): contract +27, `QueryBuilderService` +87, `ItemsService` −60/+?, one
  new test (+68).
- Target grep (`Npgsql|Dapper|_connectionString|SELECT |INSERT |UPDATE |DELETE `) on
  `ItemsService.cs` → **no hits**; `ItemsService` is 1034 lines and takes only
  `IDynamicTableStore`, `IDataModelReader`, `IFileUrlBuilder`.
- **Mutation proof reproduced independently:** deleting `AND "{column}" = @OwnerId` from
  `ClearColumnExceptAsync` makes `O2m_detach_only_clears_children_of_the_saved_parent` **fail**;
  restoring the file byte-identically → **26/26** green. The scoping test is meaningful.
- Gates re-run: build 0 errors / 15 pre-existing warnings; integration **26/26**; arch **4/4**.
- Semantics: m2m delete-then-insert preserved (empty list clears), o2m clear-except-then-set
  preserved, `CoerceId` applied to owner and related ids in the room, no ordering, no dedupe.
- Atomicity: still non-transactional by instruction — recorded as **ISS-022** for a dedicated
  failure/concurrency task.
