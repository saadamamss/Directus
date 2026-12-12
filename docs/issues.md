# DataForge — Issue Register

> Living register of discovered-but-open problems. Reviewed as a whole on **2026-12-10**
> against commit `128ddac` (`backend/`), then **re-reviewed 2026-12-10 at commit `8b7043b`**
> (items auth, test foundation, field tree, schema fixes landed — ISS-001/006/007 closed), and
> **re-reviewed 2026-12-11** after the frontend refactors, ISS-004/012/013/017/020/022 and the
> secrets work.
> **2026-12-12:** the repository became one project (`backend/` flattened to the root, web app at
> `src/Web/DataForge.Web/`). Paths in entries written before that date are historical; current
> paths are in [`docs/project.md`](project.md).
> Each item is evidence-checked in the code at that point in time — re-verify line numbers
> before acting on an old entry.
>
> - **Triage rule:** an issue becomes work by getting a task file in `tasks/` (R-030) and
>   an entry in `docs/progress.md → Next Up`. This file is the backlog of what we know,
>   not a commitment to build it.
> - **Severity:** `critical` = data/security hole in normal use · `high` = breaks or exposes
>   the product · `medium` = correctness/architecture debt with a workaround · `low` = polish,
>   consistency, or documentation drift.
> - **Status:** `open` · `accepted-limitation` (deliberate, documented) · `deferred` (has a
>   task file already).

---

## Summary

| ID | Sev | Area | Issue | Status |
|---|---|---|---|---|
| ISS-001 | high | backend | `ItemsController` has no `[Authorize]` — all item CRUD is anonymous | **fixed** (`fff1f8d`) |
| ISS-002 | high | security | Live SMTP app password sits in plaintext `appsettings.Development.json` | config fixed 2026-12-11 — password to re-enter, then test mail |
| ISS-003 | medium | backend | MailKit 4.9.0 has a known NU1902 vulnerability | **fixed** 2026-12-11 (4.18.2) |
| ISS-004 | medium | backend | Items room bypasses `QueryBuilderService` with 10 direct `NpgsqlConnection` blocks and interpolated `WHERE` | **fixed** 2026-12-11 (3 slices) |
| ISS-005 | medium | backend | Metadata cache is per-process (12 h TTL) — stale schema across replicas | documented 2026-12-11 (`docs/project.md`) |
| ISS-006 | medium | both | No automated tests and no CI (only 4 arch-wall tests) | **fixed** 2026-12-11 (backend + frontend suites and CI) |
| ISS-007 | medium | frontend | Display-template field tree is eager, depth-2, and duplicated in M2O/O2M forms | **fixed** 2026-12-10 (`docs/archive/field-tree-lazy.md`) |
| ISS-008 | medium | docs | Stale docs: archived task files and the `project.md` quickstart described pre-monolith code | **fixed** 2026-12-11 |
| ISS-009 | low | backend | `limit` is silently clamped to 100, with no signal to the caller | documented 2026-12-11 (`docs/api-formats.md`) |
| ISS-010 | low | backend | `?fields=` only controls relation resolution; SQL always selects `t.*` | documented 2026-12-11 (`docs/api-formats.md`) |
| ISS-011 | low | frontend | Legacy `components/fields` + `FileLibraryDrawer` still outside `features/` (R-020 drift) | fixed 2026-12-11 |
| ISS-012 | low | frontend | `src/types/api.ts` no longer mirrors backend DTOs (R-021 drift) | **fixed** 2026-12-11 |
| ISS-013 | low | frontend | Relation pickers hardcode `limit: 100` — silent truncation past 100 items | **fixed** 2026-12-11 |
| ISS-014 | low | backend | Dev DB password hardcoded in three design-time `DbContextFactory` classes | **fixed** 2026-12-11 |
| ISS-015 | low | backend | Deleting a referenced collection returns 409; no cascade option | accepted-limitation |
| ISS-016 | low | backend | Virtual fields (e.g. `file_metas.url`) cannot be filtered | accepted-limitation |
| ISS-017 | low | frontend | `components/ui` imports feature code (inverted dependency) | **fixed** 2026-12-11 |
| ISS-018 | low | backend | 4 module csproj point at `src/Modules/SharedKernel` — reference silently dropped (MSB9008) | **fixed** 2026-12-11 |
| ISS-019 | **high** | security | Npgsql 8.0.2 pulled in via EF provider has a known high-severity advisory (NU1903) | **fixed** 2026-12-11 |
| ISS-020 | low | backend | test projects pin legacy netstandard1.3 shims to clear advisories from `xunit 2.5.3 → NETStandard.Library 1.6.1` | **fixed** 2026-12-11 |
| ISS-021 | low | frontend | Filter model types still live in `lib/api/items.ts`, outside the type hub | **fixed** 2026-12-11 |
| ISS-022 | medium | backend | Relation writes are not transactional (m2m replace, o2m clear+set) | **fixed** 2026-12-11 |
| ISS-023 | high | security | Tracked `appsettings.json` holds a live JWT signing secret + API key, both in git history | **fixed** 2026-12-11 (config); rotate per deployment |
| ISS-024 | high | security | `docs/env-vars.md` contained a live Railway DB password and JWT secret | redacted 2026-12-11 — rotate Railway credentials |
| ISS-025 | low | backend | Item row is saved before relation writes; no whole-save unit of work | **accepted** 2026-12-11 (documented limitation) |
| ISS-026 | medium | process | `frontend/` is a git repo with 54 uncommitted files; earlier "not a git repo" claim was wrong | **fixed** 2026-12-11 (checkpoint + CI) |
| ISS-027 | low | backend | Integration test infrastructure hardcodes the dev DB password (`TestDatabase.cs`) | open |
| ISS-028 | low | backend | `wwwroot/uploads/` ignore rule is anchored, so real uploads are not ignored | **fixed** 2026-12-12 (`**/wwwroot/uploads/`) |
| ISS-029 | medium | backend/CI | Integration suite fails in CI: JWT secret resolves to the 128-bit placeholder, login 400, all 28 tests fail | **fixed** 2026-12-12 |
| ISS-030 | medium | frontend/CI | Frontend CI pinned Node 20; jsdom 31 → undici 8 needs Node ≥22.19, 13 unhandled import errors, 0 tests run | **fixed** 2026-12-12 |

---

## ISS-001 — Items API is unauthenticated

- **Severity:** high · **Status:** **fixed** 2026-12-10 (`fff1f8d`) · **Area:** backend
- **Resolution:** `[Authorize]` added to `ItemsController`; regression test asserts anonymous
  `GET /api/v1/items/*` → 401 (`ApiSmokeTests.Items_require_authentication`); live verified.
  Work record: `docs/archive/items-auth.md`.
- **Evidence (at review time):** `backend/src/Modules/Items/DataForge.Items/ItemsController.cs` declares
  `[ApiController]` + `[Route("api/v1/items")]` and no `[Authorize]`. Every other controller
  carries it (`CollectionController`, `FieldsController`, `RelationsController`,
  `FoldersController`, `UploadController`, `UsersController`, `HelpController`).
  `Program.cs` calls `AddAuthentication` + `UseAuthorization` but never registers an
  `AddAuthorization` fallback policy, so unmarked endpoints stay anonymous. `ItemsController`
  is the one controller that exposes row data from every dynamic table.

**Impact:** anyone who can reach the API port can list, create, patch, bulk-delete and
delete items in every collection, including relation and file junction tables. Cookie auth
(`CookieToHeaderMiddleware`) is irrelevant — the endpoints never check a principal.

**Direction:** add `[Authorize]` to the items controller (and audit every new controller),
then add a fallback policy (`RequireAuthenticatedUser`) as defense-in-depth so a forgotten
attribute fails closed. Verify the admin panel still works end-to-end, since it relies on the
HttpOnly cookie path, and check Postman collection expectations.

---

## ISS-002 — Real SMTP app password in plaintext dev config

- **Severity:** high · **Status:** config fixed 2026-12-11 (owner re-enters password, then verifies) · **Area:** security
- **Evidence:** `backend/src/Hosts/DataForge.Api/appsettings.Development.json:18` contains a
  real-looking Gmail app password under SMTP settings. `appsettings.json` correctly uses
  `<SET_SMTP_APP_PASSWORD>`.
- **Correction to `docs/progress.md`:** the file is in `.gitignore` (line 13) and
  `git ls-files` confirms it was **never tracked**; `git log --all` shows no history entry.
  So this is a live credential in a local plaintext file, not a committed one — but it has
  been visible in screenshots/files shared during debugging and should be treated as leaked.

**Impact:** mailbox takeover if the file is ever copied, backed up, shared, or attached to a
support thread. Password-reset mail is the only consumer today.

**Direction:** rotate the app password; move SMTP credentials to `dotnet user-secrets`
(local) and env vars (deploy); keep only empty/placeholder keys in JSON. Confirm no built
artifacts or zip uploads contain the file.

**Related config bug (2026-12-11):** dev `MailSettings:From` is `No Reply <noreply@app.com>` while
the authenticated `User` is a Gmail address. Gmail rejects or rewrites a `From` it does not own, so
reset mail fails even with a valid app password. Set `From` to the Gmail account (or a verified
alias). Tracked in `tasks/secrets-externalization.md`.

---

## ISS-003 — MailKit 4.9.0 known vulnerability

- **Severity:** medium · **Status:** fixed 2026-12-11 · **Area:** backend
- **Fixed:** MailKit → 4.18.2 (MimeKit resolves to 4.18.2 too) during the dependency sweep
  (`docs/archive/dependency-security-sweep.md`); `Mail/MailService.cs` compiles unchanged.
- **Residual:** the MailKit bump pulls the 10.x `System.Security.Cryptography.Pkcs` line, pinned
  explicitly at 10.0.16; revisit on the next MailKit bump.

---

## ISS-004 — Items room bypassed `QueryBuilderService` with raw SQL

- **Severity:** medium · **Status:** fixed 2026-12-11 · **Area:** backend
- **Fixed in three slices** (`docs/archive/items-relations-characterization.md`,
  `docs/archive/items-relations-reads.md`, `docs/archive/items-relations-writes.md`):
  1. eight relation-resolution tests pinned the contract first (suite 17 → 25);
  2. the 8 read sites moved to `FindManyByColumnAsync` (multi/single value, optional projection)
     and `FindOneByColumnAsync`; `SqlWhere`/`BuildIn` and every SQL string left the read path;
  3. the 2 write sites moved to `ReplaceJunctionsAsync`, `ClearColumnExceptAsync`,
     `SetColumnForRowsAsync`.
- **Result:** `ItemsService` contains **no SQL, no `NpgsqlConnection`, no `_connectionString` and no
  sanitizer** (1139 → 1034 lines); it reaches the database only through `IDynamicTableStore`.
  All queries are parameterized; every identifier is sanitized in `QueryBuilderService`.
  Integration 26/26, arch 4/4.
- **Follow-up:** relation writes are still non-transactional → **ISS-022**.

---

## ISS-005 — Per-process metadata cache goes stale across replicas

- **Severity:** medium · **Status:** documented 2026-12-11 (decision: document, not implement) · **Area:** backend
- **Documented:** `docs/project.md → Deployment shape` now states "single backend instance only" and
  explains the 12 h TTL / per-process invalidation, so scaling out is a deliberate decision.
- **Evidence:** `backend/src/Modules/DataModel/DataForge.DataModel/DataModelCache.cs` is a
  singleton wrapping `IMemoryCache`, `TimeSpan.FromHours(12)` TTL; `Program.cs:177-178`
  registers `AddMemoryCache()` + `AddSingleton<DataModelCache>()`. Invalidation is
  `_cache.Remove` inside the process that performed the write.

**Impact:** with more than one API instance (containers, scale-out), collection/field/relation
edits made on replica A are invisible to replica B for up to 12 hours — wrong columns in
queries, wrong relation resolution, and filter 400s against fields that do exist. A single
process is fine today, so this is a deployment-shape footgun rather than a current bug.

**Direction:** either document "single instance only" loudly, or add cross-process
invalidation (Postgres `LISTEN/NOTIFY` on a metadata channel, a `SchemaVersion` row checked
per request, or Redis) and drop the TTL. Also consider warming the snapshot at startup to
avoid the two cold queries on the first request.

---

## ISS-006 — No automated tests or CI

- **Severity:** medium · **Status:** fixed 2026-12-11 (both repos have tests + CI) · **Area:** both
- **Resolution:** backend integration suite (28 tests, real Postgres, CI workflow
  `backend/.github/workflows/ci.yml`) + frontend Vitest/RTL suite (110 tests). The frontend **is**
  a git repo and now has its own workflow (`frontend/.github/workflows/ci.yml`: `npm ci` → test →
  `tsc` → build). Work records: `docs/archive/test-foundation.md`, `docs/archive/frontend-tests.md`.
- **Evidence (at review time):** `backend/tests/` contains only `DataForge.ArchTests` (4 wall tests,
  `RoomBoundaryTests.cs`). No frontend test runner in `frontend/package.json`; no workflow
  config at the workspace root.

**Impact:** every regression is caught by manual Swagger/Postman/admin clicks (R-033).
The items engine is the riskiest area — relation resolution, filters, junction writes — and
it has no characterisation tests, so ISS-004 refactors are unnecessarily risky.

**Direction:** highest value per hour is a small integration suite against a scratch
Postgres database (Testcontainers or a `DataForgeTest` DB) covering: collection+field DDL
lifecycle, item CRUD, m2o/o2m/m2m resolution, and the filter compiler. Add `dotnet test` +
`npm run build` to CI after that.

---

## ISS-007 — Eager, depth-2, duplicated display-template field tree

- **Severity:** medium · **Status:** **fixed** 2026-12-10 · **Area:** frontend
- **Resolution:** the tree is lazy (depth 15, `loadChildren`) and the duplicated builder now
  lives once in `features/fields/components/interfaces/field-branch.ts`. Work record:
  `docs/archive/field-tree-lazy.md`.
- **Evidence (at review time):** plan and file list in `tasks/field-tree-lazy.md`. `O2mInterfaceForm` and
  `M2oInterfaceForm` each build a shallow tree with an identical `buildFieldTree` helper.

**Impact:** display templates cannot reference fields deeper than two relation hops, and any
fix must be made twice.

**Direction:** already planned — implement lazily in `shared/ui/tree-select.tsx`, cap depth
at 15, and delete the duplicated builders. Check the proposed `loadChildren` sketch against
the current `RelationResponse` shape before copying it.

---

## ISS-008 — Stale archived docs

- **Severity:** medium · **Status:** fixed 2026-12-11 · **Area:** docs
- **Fixed:** `docs/archive/frontend-refactor-plan.md` no longer claims the plan "is not fully
  landed" — the header states everything landed 2026-12-11 and the old "Verified state" is kept as
  a dated snapshot; `docs/archive/items-core-issues.md` points at `docs/archive/item-form-ux.md`
  instead of a task file that no longer exists; `docs/project.md` no longer says "No tests, no CI
  (yet)" and lists the real suites.
- **Evidence (at review time):** the archived task files pointed at `backend/Items/...`, an 812-line
  item page, and `GET /api/items/...` without `/v1` — all pre-monolith.

---

## ISS-009 — `limit` silently clamped to 100

- **Severity:** low · **Status:** documented 2026-12-11 (decision: document, not implement) · **Area:** backend
- **Documented:** `docs/api-formats.md` states the cap, that the response `limit` reports the applied
  value, and that callers must page rather than assume their request was honoured.
- **Evidence:** `QueryBuilderService.FindManyAsync` line 33: `limit = Math.Min(limit, 100)`.
  The response's `limit` field reports the clamped value, so a caller asking for 500 gets
  100 rows and no error or flag. Frontend list pages request 100 explicitly.

**Impact:** exports/integrations using `?limit=` silently lose rows; `totalPages` math is
still consistent, which makes the truncation easy to miss.

**Direction:** pick a deliberate contract — either document the cap in `docs/api-formats.md`
and return the clamped value (status quo, documented), or reject `limit > 100` with a 400,
or add cursor pagination for full export. Frontend should read `limit` from the response
rather than assuming its request was honoured.

---

## ISS-010 — `?fields=` does not project SQL columns

- **Severity:** low · **Status:** documented 2026-12-11 (decision: document, not implement) · **Area:** backend
- **Documented:** `docs/api-formats.md` describes `fields` as relation depth only, with no SQL
  projection.
- **Evidence:** `QueryBuilderService.FindManyAsync` always runs `SELECT t.*`; the
  relationship between `?fields=` and SQL selection is one-way — `?fields=` is consumed only
  by `ItemsService.ResolveRelationsBatchAsync` to decide relation depth. Callers cannot
  request a subset of stored columns.

**Impact:** a 50-column table with a 3-field form still transfers every column; the query
string suggests projection that does not happen. Cost is bandwidth, not correctness.

**Direction:** document `?fields=` as "relation depth only" in `docs/api-formats.md` until
column projection exists. If projection is wanted, build it in `QueryBuilderService` behind
the same contract so filters and counts still work.

---

## ISS-011 — Feature folders still split across `src/components/` and `src/features/`

- **Severity:** low · **Status:** fixed 2026-12-11 · **Area:** frontend
- **Fixed:** items table, collections and files pages moved under `features/`
  (`docs/archive/items-table-extract.md`, `docs/archive/collections-extract.md`,
  `docs/archive/files-extract.md`); `FieldForm`/`FieldTypeCard` and `FileLibraryDrawer` moved in
  `docs/archive/iss-011-remainder.md`. `src/components/` now holds only `auth/` (layout-level),
  `layout/`, `ui/` and `Logo.tsx`.

**Follow-up:** the leftover inverted dependency (`components/ui` importing feature code) is
tracked separately as **ISS-017**.

---

## ISS-012 — `src/types/api.ts` was not the DTO mirror

- **Severity:** low · **Status:** fixed 2026-12-11 · **Area:** frontend
- **Fixed:** `src/types/api.ts` now declares all 25 wire DTOs and imports nothing; every
  `lib/api/*` module re-exports its DTOs (`import type` + `export type { … }`), so call sites were
  untouched. `Item` is declared once, and `ItemsResponse` is `PaginatedResult<Item>` — the actual
  backend envelope (`items,total,page,limit,totalPages,hasNext,hasPrev`); previously the frontend
  type omitted the last four. See `docs/archive/types-mirror.md`.
- **Deferred:** the filter model in `lib/api/items.ts` → **ISS-021**.

---

## ISS-013 — Relation pickers truncate at 100 items

- **Severity:** low · **Status:** fixed 2026-12-11 · **Area:** frontend
- **Fixed:** `RelatedItemsDrawer` uses `useInfiniteQuery` (50/page) with a debounced labelled search
  over `?search=`, a "Showing X of Y" footer and "Load more"; `useItemsByIds` resolves labels for
  selected ids outside the first page via bounded `fetchItem` lookups (25 max) and renders a visible
  `#id` fallback beyond that. See `docs/archive/relation-picker-paging.md`.
- **Remaining:** >25 selected ids that all sit outside the first 100 still show `#id` — visible by
  design, recorded in the archive.

---

## ISS-014 — Hardcoded dev DB password in design-time factories

- **Severity:** low · **Status:** fixed 2026-12-11 · **Area:** backend
- **Fixed:** each of the three factories calls an identical private `ResolveConnectionString()`:
  `ConnectionStrings__DefaultConnection` env var → the Api host's `appsettings.json` with
  `appsettings.Development.json` overriding (walking up from the CWD, `System.Text.Json`, no new
  package) → `InvalidOperationException` with the remedy. Values starting with `<` count as unset.
  `grep -rn "pass1234" --include=*.cs src` is clean. See
  `docs/archive/design-time-connection.md`.
- **Evidence (at review time):** the connection string
  `Host=localhost;Database=DataForgeDB;Username=postgres;Password=pass1234;` is duplicated in
  `DataModelDbContextFactory.cs:16`, `IdentityDbContextFactory.cs:16`,
  `StorageDbContextFactory.cs:16`, and again in `appsettings.Development.json:12`.

**Impact:** low (local-only Postgres), but it hardcodes the deployment shape into three
tracked files and will bite whoever scaffolds a new room or runs migrations on another
machine.

**Direction:** read `appsettings.json`/`appsettings.Development.json` from the factory
(`ConfigurationBuilder` + `AddJsonFile`) or use `UserSecretsId`; centralise the string in one
place.

---

## ISS-015 — 409 when deleting a referenced collection (accepted)

- **Severity:** low · **Status:** accepted-limitation · **Area:** backend
- **Evidence:** `CollectionService.DeleteAsync` classifies incoming relations and throws
  `InvalidOperationException` naming `"collection.field"` before any DDL; the exception filter
  maps it to `409 CONFLICT`. Shipped with the collection-delete cleanup on 2026-12-10
  (`docs/archive/collection-delete-relations.md`).

**Impact:** deliberate — half-applied schema drops are worse. The trade-off is that deleting
a parent collection requires manually deleting every referencing relation field first, which
is a multi-step admin chore for big schemas.

**Direction:** leave as-is unless users ask for destructive cascade. If cascade is added,
it must drop referencing FK columns/junctions in one transaction and state so in the 409
message. Any change to this needs its own task file.

---

## ISS-016 — Virtual fields cannot be filtered (accepted)

- **Severity:** low · **Status:** accepted-limitation · **Area:** backend
- **Evidence:** filter compilation only knows stored columns; `file_metas.url` is computed on
  read by `EnrichFileMetaWithUrl`, so `?filter[url][_contains]=…` returns 400. Documented in
  `docs/archive/filters-api.md`.

**Impact:** files must be filtered on `filename_disk` or `type` instead. Correct behaviour —
virtual columns have no SQL predicate — but surprising to API consumers.

**Direction:** document the limitation in `docs/api-formats.md` (or reject virtual fields
with a clearer message naming the stored alternatives). Add a computed-column registry only
if a real use case appears.

---

## Checked and found healthy (2026-12-10)

Recorded so the next session does not re-investigate these:

- Collection delete cleans owned m2o/o2m/m2m/files relations in both directions; verified 0
  orphan rows and a clean child table in the archived task.
- The filter compiler is parameterized and translates Postgres 42703/22P02/42883 into 400s.
- Metadata cache invalidates correctly within one process (generation-counter race guard).
- Relation depth `?fields=*.*` resolves file URLs through `IFileUrlBuilder` and does not
  N+1 on list reads (batched `IN` queries).
- Arch walls are green (4/4) and the solution builds with 0 errors.

---

## Suggested triage order

1. **ISS-001** — one attribute plus a fallback policy; closes the widest hole.
2. **ISS-002** — rotate the SMTP app password; minutes, and it is the last plaintext secret.
   (The dependency advisories — ISS-019/ISS-003 — were cleared on 2026-12-11.)
3. **ISS-006** — a minimal integration suite first, because ISS-004 (SQL consolidation) is
   unsafe without it.
4. **ISS-004**, **ISS-005** — architecture/deployment debt; schedule together since both
   touch the DataModel/Items boundary.
5. **ISS-008** — cheap docs cleanup that makes every future session faster.
6. Remaining frontend lows (**ISS-013**, **ISS-021**) with unrelated UI work,
   and **ISS-007** when the display-template flow is next touched.

---

## ISS-017 — `src/components/ui` imported feature code (inverted dependency)

- **Severity:** low · **Status:** fixed 2026-12-11 · **Area:** frontend
- **Fixed:** `CreateRelatedItemDrawer` moved to
  `features/items/components/ItemForm/CreateRelatedItemDrawer.tsx`; its `ItemFormField`/`FilesField`
  imports are relative and `M2OField`/`M2MField`/`O2MField` use the new path.
  `grep -rn "@/features/" src/components` → no hits. `RelatedItemsDrawer` stays in `components/ui`
  because it has no feature imports. See `docs/archive/create-related-drawer-move.md`.

---

## ISS-021 — Filter model types live outside the DTO hub

- **Severity:** low · **Status:** fixed 2026-12-11 · **Area:** frontend
- **Fixed:** `FilterOperator`/`FilterLogic` live in `src/types/api.ts` (hub still import-free); the
  editor model, constants and serialization helpers moved verbatim to
  `features/items/components/filters/filter-model.ts` with their 26 tests. `lib/api/items.ts` is
  API-only again. See `docs/archive/filter-types-hub.md`.
- **Evidence:** `lib/api/items.ts` still declares `FilterOperator`, `FilterLogic`,
  `FilterValueKind`, `FilterConditionKind`, `FilterCondition`, `FilterGroup` plus helpers. They
  were deliberately left in place by `docs/archive/types-mirror.md` because they mix the wire
  format with editor state (interface hints, value-kind detection).

**Impact:** small inconsistency with R-021 now that every other DTO lives in `src/types/api.ts`;
someone looking for the filter contract looks in the hub and finds nothing.

**Direction:** split the two roles — keep the wire shape (`FilterNode`/operators) in
`src/types/api.ts`, and the editor-state helpers next to the filter UI in
`features/items/components/Filters/` (or `lib/filter/`). Needs its own review because the UI
depends on the helper signatures; do not do it as drive-by cleanup.

---

## ISS-022 — Relation writes were not transactional

- **Severity:** medium · **Status:** fixed 2026-12-11 · **Area:** backend
- **Fixed:** `ReplaceJunctionsAsync` and the new `ReplaceO2mChildrenAsync` each open one connection
  and one transaction (commit once, errors propagate/roll back). The o2m pair `ClearColumnExceptAsync`
  + `SetColumnForRowsAsync` was collapsed into the single method, so the clear and the re-attach
  share a transaction; both old methods were deleted (no other callers).
- **Tests:** `M2m_replace_rolls_back_when_a_related_id_does_not_exist` (FK violation mid-replace) and
  `O2m_replace_rolls_back_when_the_attach_step_fails` (test-only `CHECK … NOT VALID` blocks the
  re-attach). Both were proven meaningful by disabling the transaction (partial junction / detached
  child), then restored. Suite **26 → 28**. See `docs/archive/relation-writes-transactions.md`.
- **Follow-up:** whole-save atomicity (item row + relations) → **ISS-025**.

---

## ISS-023 — Tracked config holds a live JWT secret and API key

- **Severity:** high · **Status:** fixed 2026-12-11 (placeholders in config; per-deployment rotation) · **Area:** security
- **Evidence:** `backend/src/Hosts/DataForge.Api/appsettings.json` (tracked) contains a 46-char
  `JwtSettings:Secret` and a 24-char `ApiKey`. `git log --all -S<value>` shows both in **4 commits**
  (`7bf8db3`, `2ece382`, `b6c2123`, …). The JWT secret signs access tokens; `ApiKeyMiddleware`
  exists but is **not registered** in `Program.cs`, so the API key is dead config.
- **Contrast with ISS-002:** the SMTP password was never committed (gitignored file, absent from
  history) — this one is the opposite and was missed by the earlier review.
- **Impact:** any clone of the repo can forge a valid access token for a deployment that has not
  overridden the secret. Removing the value from the file does not remove it from history, so the
  deployed secret must be rotated, not just moved.
- **Direction:** placeholders in tracked JSON; values in `dotnet user-secrets` locally and env vars
  in deployment; fail-fast when a placeholder survives outside Development. Tracked as
  `tasks/secrets-externalization.md`. History is not rewritten; each deployment gets a new secret.

---

## ISS-024 — `docs/env-vars.md` carried live Railway credentials

- **Severity:** high · **Status:** redacted 2026-12-11 · **Area:** docs/security
- **Evidence:** `docs/env-vars.md` contained a real Railway Postgres host/user password and a JWT
  secret in plain text (found while externalizing secrets). Both replaced with `<SET_DB_PASSWORD>` /
  `<SET_JWT_SECRET>`. The file lives in the workspace root, which is **not a git repo**, so there is
  no commit history to purge — but it may have been shared or screenshotted.
- **Action (owner):** rotate the Railway database password and any JWT secret that was deployed with
  the old value. The redaction removes the value from the file only.
- **Direction:** treat deployment values as env vars only; keep placeholders in docs.

---

## ISS-025 — Item row is not in the relation transaction

- **Severity:** low · **Status:** **accepted 2026-12-11** (documented limitation) · **Area:** backend
- **Evidence:** `ItemsService.CreateAsync`/`UpdateAsync` insert/update the item row through
  `IDynamicTableStore` first and only then persist m2m/o2m relations. Those relation writes are
  individually atomic (ISS-022), but a relation failure leaves the item's own columns committed while
  its relations roll back to the previous state.
- **Impact:** a failed save can leave an item half-updated (scalars new, relations old). The client
  sees an error, yet part of the change stuck. Needs a concurrent/failed-save scenario to observe.
- **Decision (2026-12-11):** accepted and documented rather than fixed. A fix requires a
  unit-of-work contract on the store (`BeginTransaction`/`Commit` around the row write **and** the
  relation writes), which reopens the 12-method `IDynamicTableStore` interface, every implementation
  and every existing test — a redesign, not a patch. The window is narrow (row commit succeeds, a
  relation statement then fails) and the failure is visible to the caller as an error. Recorded in
  `docs/project.md → Save atomicity`.
- **Direction if it is ever revisited:** unit-of-work on the store contract, plus a failure test that
  proves both the row and the relations roll back together.


---

## ISS-026 — Frontend working tree is uncommitted (and the repo was misrecorded)

- **Severity:** medium · **Status:** fixed 2026-12-11 · **Area:** process
- **Fixed:** the 54-file working tree was committed as one checkpoint
  (`e66b1ec refactor(frontend): feature-based structure, tests, relation picker paging`) and a CI
  workflow was added on top (`e2e3cbb ci(frontend): add GitHub Actions workflow`) running
  `npm ci` → `npm test` → `npx tsc --noEmit` → `npm run build` on push/PR. Pushed 2026-12-12 to
  `origin/main` (`633f503..e2e3cbb`).
- **Evidence (at review time):** `frontend/` **is** a git repo (`main`, remote
  `saadamamss/Directus-front`, last commit `633f503` 2026-10-26) with **54 changed files** holding
  this session's refactors (path moves, extractions, new tests) plus 3 staged files. Earlier project
  memory said "the frontend is not a git repo", which was wrong and was also the stated reason
  frontend tests could not run in CI (see ISS-006).
- **Impact (then):** no checkpoint existed for the frontend work; a bad edit could not be reverted
  with git, and no CI workflow existed. The repo history still belongs to the pre-DataForge project —
  go-forward work is committed per task.

---

## ISS-027 — Integration test infrastructure hardcodes the dev DB password

- **Severity:** low · **Status:** open · **Area:** backend
- **Evidence:** `tests/DataForge.IntegrationTests/Infrastructure/TestDatabase.cs` builds its admin and
  test connection strings from
  `Host=localhost;Database=…;Username=postgres;Password=pass1234;`. ISS-014 cleaned `src/` only; this
  file was out of that job's scope.
- **Impact:** the suite owns a throwaway database, so the value is not a deployment secret — but it
  is now the last hardcoded `pass1234` in tracked C#, and it assumes a local trust/password Postgres
  with `postgres`/`pass1234`.
- **Direction:** read the admin connection from `ConnectionStrings__DefaultConnection` (same rule as
  the design-time factories) or an explicit `TEST_POSTGRES_CONNECTION` variable, defaulting to the
  current local string; keep the CI service in `backend/.github/workflows/ci.yml` in sync. Small,
  no product code involved.

## ISS-028 — `wwwroot/uploads/` ignore rule never matched the real upload path

- **Severity:** low · **Status:** fixed 2026-12-12 (monorepo move) · **Area:** backend
- **Evidence:** `backend/.gitignore:10` was `wwwroot/uploads/`. A pattern containing a slash is
  anchored to the `.gitignore` directory, so it only matched `backend/wwwroot/uploads/` — which did
  not exist. Uploads actually land in `src/Hosts/DataForge.Api/wwwroot/uploads/` and were **not**
  ignored: 5 files from earlier sessions are already tracked, and a new test upload
  (`images/0376de8a-…png`, 123 KB, 2026-12-12) showed up as untracked.
- **Impact:** runtime/user uploads can be committed by accident and bloat the repo; `git status`
  never looks clean after someone exercises the upload feature.
- **Fixed:** the root `.gitignore` now uses `**/wwwroot/uploads/`, so uploads are ignored at any
  depth. The five files already tracked stay tracked (removing them from the index is a separate
  decision).

---

## ISS-029 — Integration tests fail in CI because the JWT secret is a 128-bit placeholder

- **Severity:** medium · **Status:** fixed 2026-12-12 · **Area:** backend/CI
- **Fixed:** `ApiFixture` supplies a test-only 432-bit `JwtSettings:Secret` and `ApiKey`, both as
  process environment variables (needed because `Program.cs` reads `JwtSettings` eagerly for token
  validation) and in the in-memory test configuration, restoring the previous values on dispose.
  The CI integration step carries the same test-only values. Repro `JwtSettings__Secret='<SET_JWT_SECRET>'`
  went 28/28 failed → 28/28 passed. See `docs/archive/ci-test-jwt-secret.md`.
- **Evidence:** run **48974371435** (`backend-ci`, `3e7b7d4`) fails **28/28** in 3.8 s.
  `JwtSettings:Secret` resolves to the tracked placeholder `<SET_JWT_SECRET>` (16 chars = 128 bits);
  `AuthService.GenerateAccessToken` throws
  `IDX10720: … the key size must be greater than: '256' bits, key has '128' bits`, login returns 400,
  and `ApiFixture.InitializeAsync` (`ApiFixture.cs:60`) fails the collection fixture — so even
  `Health_endpoint_is_public_and_healthy` reports failure. Locally the suite is green only because
  user-secrets supply a valid secret.
- **Impact:** `main` is red on GitHub Actions; the suite is not self-contained and will fail for any
  contributor without user-secrets. Introduced by the secrets externalization (`75cc9bd`).
- **Direction:** give `ApiFixture` its own test-only `JwtSettings:Secret` (≥32 bytes) and `ApiKey`
  through the in-memory configuration it already uses for the connection string, and mirror those
  values as env vars on the CI test step. Optional hardening: treat secrets shorter than 32 bytes as
  unset in `StartupSecretsValidator` so this fails at startup, not at login.

## ISS-030 — Frontend CI ran on Node 20, which jsdom 31 / undici 8 cannot load

- **Severity:** medium · **Status:** fixed 2026-12-12 · **Area:** frontend/CI
- **Fixed:** the workflow uses **Node 24** (matches the dev machine), with a comment explaining the
  minimum. `jsdom@31.1.0` → `undici@8.14.1` requires Node ≥22.19 because `undici` calls
  `zlib.createZstdDecompress.bind(...)`, and that API does not exist on Node 20.
- **Evidence:** run **48974384149** (`frontend-ci`, `e2e3cbb`): 13 test files, **0 tests run, 13
  unhandled errors**, `TypeError: Cannot read properties of undefined (reading 'bind')` at
  `node_modules/undici/lib/interceptor/decompress.js:78`. Reproduced locally under
  `npx -y node@20.20.2 … vitest run`; Node 24 runs 110/110.
- **Direction (if this recurs):** keep CI on a Node ≥22.19; do not downgrade jsdom/undici to satisfy
  an old runner. See `docs/archive/frontend-ci-node.md`.
