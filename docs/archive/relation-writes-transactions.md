# Task: transactional relation writes (ISS-022)

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** MEDIUM · **Area:** backend · **Created:** 2026-12-11

## Problem / Goal

After ISS-004 every SQL statement lives in `QueryBuilderService`, but the relation writes are not
atomic:

| Operation | Today | Failure leaves |
|---|---|---|
| `ReplaceJunctionsAsync` | `DELETE` owner's rows, then one `INSERT` per related id | junction emptied or half-filled — the old relations are gone |
| o2m save | `ClearColumnExceptAsync` (one call/connection) then `SetColumnForRowsAsync` (another call/connection) | children detached but not re-attached |

Because both now sit behind the wall, this is a store-only change: wrap each operation in one
connection + one transaction, and collapse the o2m pair into a single store method so they can share
it. No Items-room SQL returns; `ItemsService` keeps parsing payloads only.

## Plan

- [x] `IDynamicTableStore`: add **one** method and retire two:
      ```csharp
      Task ReplaceO2mChildrenAsync(string tableName, string fkColumn, object ownerId,
                                   IReadOnlyCollection<object> childIds);
      ```
      Implementation = today's `ClearColumnExceptAsync` + `SetColumnForRowsAsync` body, executed on
      **one** connection inside **one** transaction, same order, same `CoerceColumnValue` calls,
      same empty-list behaviour (`childIds` empty → every child of the owner is detached).
      Delete `ClearColumnExceptAsync` and `SetColumnForRowsAsync` from interface + implementation
      (verify no other callers).
- [x] `ReplaceJunctionsAsync`: one connection, `BeginTransactionAsync`; `DELETE` + all `INSERT`s with
      `transaction:` passed to every `ExecuteAsync`; commit once. Keep identifier sanitization,
      `CoerceColumnValue`, delete-then-insert order, no dedupe, empty list = owner ends with no rows.
- [x] `ItemsService.SaveO2mRelations`: call `_qb.ReplaceO2mChildrenAsync(...)` once instead of the two
      calls. Payload parsing untouched.
- [x] On any exception the transaction must **roll back** (let it propagate; the controller's
      existing error path returns the 500 envelope). Do not swallow, retry or log-and-continue.
- [x] Add **two** fault-injection tests to `tests/DataForge.IntegrationTests/ItemsRelationsTests.cs`:
      1. **m2m rollback** — parent with `related: [a, b]`; update with `related: [a, <bogus id>]`
         where the bogus id does not exist in the related table → the request fails (non-2xx) **and**
         the junction still contains exactly the original two rows.
      2. **o2m rollback** — parent A with two children; then add a test-only constraint on the child
         table that forbids `fk = A` (`ALTER TABLE "{child}" ADD CONSTRAINT ... CHECK ("{fk}" IS
         DISTINCT FROM {A})` — `NULL` passes, `A` fails). Update A with `children: [c1]` → the clear
         step nulls `c2`, the set step violates the constraint → the request fails **and** both
         children still point at A. Use the test DB directly for the DDL; if the harness makes that
         awkward, say so, use the best deterministic failure available, and record the limitation.
      Both tests must be **proven meaningful**: revert the transaction locally and watch them fail
      (partial junction / detached child), then restore. Report the mutation result.
- [x] Do not change the success-path semantics: same statements, same order, same rows, same API
      responses. Existing 26 tests must stay green.
- [x] Verify: `dotnet build DataForge.slnx --no-incremental` (0 errors, same 15 warnings) ·
      `dotnet test tests/DataForge.IntegrationTests/...` → **28/28** · `dotnet test
      tests/DataForge.ArchTests/...` → 4/4.
- [x] Report: the contract diff (one added, two removed), transaction scope, mutation evidence,
      and any failure mode you could not reproduce deterministically.

## Result

| Item | Outcome |
|---|---|
| Contract diff | `IDynamicTableStore`: **+1** `ReplaceO2mChildrenAsync(tableName, fkColumn, ownerId, childIds)`; **−2** `ClearColumnExceptAsync`, `SetColumnForRowsAsync` (zero remaining references — `grep` clean) |
| Transaction scope | `ReplaceJunctionsAsync`: one connection, one `BeginTransactionAsync`, `DELETE` + every `INSERT` with `transaction:`, single commit. `ReplaceO2mChildrenAsync`: one connection, one transaction, clear-except then set, single commit. Default isolation, no savepoints/retries |
| Success path | Same statements, same order, same `CoerceColumnValue` calls, same empty-list behaviour (`childIds` empty → one clear-all statement, no set; `relatedIds` empty → delete only). No API/DTO change |
| `ItemsService` | `SaveO2mRelations` now makes one store call; payload parsing untouched (`ItemsService` still SQL-free) |
| Tests | +2 in `ItemsRelationsTests.cs` (suite 26 → **28**): `M2m_replace_rolls_back_when_a_related_id_does_not_exist`, `O2m_replace_rolls_back_when_the_attach_step_fails` |
| Mutation proof | With `BeginTransactionAsync`/`CommitAsync` removed (statements still executed), both tests fail with the predicted partial state: m2m junction **2 → 1 row** (delete + first insert committed, bogus insert rejected); o2m dropped child **left detached** (`parent_ref` NULL, expected 1 row pointing at the parent, got 0). Restored → 28/28 green |
| Gates | `dotnet build DataForge.slnx --no-incremental` → **0 errors, 15 warnings** (same pre-existing set) · integration **28/28** · arch **4/4** |

### Execution notes

- Failure triggers used: m2m = FK violation on the junction's `REFERENCES` column with a nonexistent
  related id (`2_000_000_000`, asserted absent first); o2m = test-only
  `CHECK ("parent_ref" IS DISTINCT FROM <parent>) NOT VALID` — `NOT VALID` is required, otherwise
  `ALTER TABLE` would reject the rows that already point at the parent, while new updates are still
  enforced. `NULL` passes the check, so the clear step succeeds and the set step fails.
- `TestDatabase` gained a public `ExecuteAsync(sql, params)` for that DDL (test infrastructure only).
- No deviation from the plan; no failure mode was left unreproduced.
- Not done (out of scope): the item row itself is still written before the relation writes, so a
  relation failure leaves the item's own columns updated while its relations roll back. Making the
  whole item save atomic is a larger change (store contract would need a unit of work).

## Notes / Findings

- Junction tables have **no unique constraint** on `(owner, related)` (`DdlService.CreateJunctionTableAsync`),
  so duplicate ids are legal — do not use duplicates as the failure trigger. FK violations and a
  test-only `CHECK` are the deterministic options.
- o2m child ids that simply do not exist are a silent no-op (`UPDATE ... WHERE id IN` matches 0
  rows) — not a failure; that is why the rollback test needs the constraint.
- Do **not** add retries, savepoints, isolation-level tuning or optimistic concurrency. One
  transaction per operation, default isolation, propagate errors.
- The stale `DataForge.Api` on `:5000` may still be running an old build; use `--no-launch-profile`
  and a free port for manual checks, and never touch `:3000` (frontend).
- Out of scope: `FilterSqlGenerator`, DDL, DTOs, frontend, docs (`progress.md`, `rules.md`,
  `issues.md` are coordinator-owned). Fixture owns `DataForgeDB_Test`.
- Record deviations and remaining gaps in this file's Notes and report back.

### Coordinator verification (2026-12-11)

- Diff = 5 files (+175/−68): contract +1/−2 (`ReplaceO2mChildrenAsync` added,
  `ClearColumnExceptAsync`/`SetColumnForRowsAsync` removed), `QueryBuilderService` rewired with one
  connection + `BeginTransactionAsync` per operation, `ItemsService` now calls the new method once,
  `TestDatabase` gained `ExecuteAsync`, 2 tests added.
- `grep` confirms zero remaining references to the two removed methods.
- **Mutation proofs reproduced independently** (first attempt was invalid — Npgsql auto-enlists
  commands in the active transaction even when `transaction: null` is passed; disabling
  `BeginTransactionAsync` is the correct mutation):
  - m2m autocommit → `M2m_replace_rolls_back_when_a_related_id_does_not_exist` **fails**;
  - o2m autocommit → `O2m_replace_rolls_back_when_the_attach_step_fails` **fails**;
  - files restored byte-identically (`git diff --stat` matches the agent's report) → **28/28**.
- Gates re-run: build 0 errors / 15 pre-existing warnings; integration **28/28**; arch **4/4**.
- Success-path semantics preserved: same statements, same order, same coercion, no dedupe, empty
  list still detaches all; mock ordering not introduced.
- New record: whole-save atomicity (item row committed before relation writes) → **ISS-025**.
