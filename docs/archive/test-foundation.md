# Task: backend integration test + CI foundation

> ✅ **COMPLETED 2026-12-10**
>
> **Status:** DONE · **Priority:** HIGH · **Area:** backend · **Created:** 2026-12-10

## Problem / Goal

The project has **no automated tests and no CI** (`docs/progress.md → Known Issues`). Every
recent regression (duplicate M2O effect, orphaned `relation_metas` on collection delete,
metadata-cache staleness) was caught by hand. Goal: a thin, high-value integration suite that
exercises the real HTTP surface against a real PostgreSQL database, plus a CI workflow that
runs build + arch walls + integration tests.

## Plan

- [x] Add `public partial class Program { }` to the API host so `WebApplicationFactory<Program>` can boot it.
- [x] Create `tests/DataForge.IntegrationTests/` (xunit + `Microsoft.AspNetCore.Mvc.Testing` + `Npgsql`), add to `DataForge.slnx`.
- [x] Fixture: drop/create `DataForgeDB_Test`, boot the app with `ConnectionStrings:DefaultConnection` overridden, let the startup migration baseline + identity seeder run, log in once via `/api/v1/auth/login` and keep the cookie.
- [x] Helpers: unique collection names per test (`it_<8 hex>`), create collection/field/item via the HTTP API, cleanup in fixture teardown.
- [x] Tests:
  - [x] health + login + cookie auth required on unauthenticated request
  - [x] collection → m2o field → item → `?fields=*.*` resolves the related object → delete collection → 0 orphan `relation_metas`, table gone
  - [x] o2m field creation: hidden child m2o field + child FK column exist; parent delete removes both
  - [x] m2m field: junction table + two relation rows; parent delete drops the junction
  - [x] filters: `_eq`, `_in`, `_contains`, `_null`, relation traversal `_some`, `_count`, `_or`; invalid filter → 400
  - [x] delete a collection referenced by an incoming m2o → 409, state unchanged
- [x] CI: `backend/.github/workflows/ci.yml` — Postgres service container, `dotnet build`, arch tests, integration tests.
- [x] Verify locally (`dotnet test`), update task + `docs/progress.md`, archive.

## Notes / Findings

- `backend/` is its own git repo → the workflow lives at `backend/.github/workflows/`.
- `appsettings.Development.json` is gitignored; tests must not depend on it — override the connection string in the factory.
- Local Postgres: `Host=localhost;Database=DataForgeDB;Username=postgres;Password=pass1234;`.
- Login rate limit is 5/min (`login` policy) — keep one login per fixture, not per test.
- The metadata cache is process-wide (`IMemoryCache`); the factory boots one process, which matches production behaviour.

## Result (2026-12-10)

Added `tests/DataForge.IntegrationTests` (xunit + `Microsoft.AspNetCore.Mvc.Testing` + Npgsql) and
registered it in `DataForge.slnx`. `Program` is now `public partial` so the factory can boot the
real host.

### How it runs

- `TestDatabase` drops/creates a throwaway `DataForgeDB_Test` before the suite and drops it after.
- `ApiFixture` boots the real API host via `WebApplicationFactory<Program>` with the connection
  string overridden **before** the host starts (the host reads it during `Program`), points the
  content root at `src/Hosts/DataForge.Api` (the factory cannot infer it from `.slnx`), and lets
  the normal startup migration baselining + identity seeder populate the schema.
- One login per run; the `accessToken` cookie is sent manually because login issues
  `Secure`/`SameSite=None` cookies and the test server speaks HTTP.
- Tests use unique `it_*` collection names, so they share one host without colliding.

### Coverage (8 tests, all green)

| Test | Asserts |
|---|---|
| health | public, `status=healthy`, `database=connected` |
| collections auth | anonymous → 401 |
| authenticated listing | 200 + array envelope |
| unknown collection | 404 |
| relational lifecycle | o2m creates child FK + hidden m2o; m2o creates column; m2m creates junction; image creates FK; item create + `?fields=*.*` resolves the related row; delete drops parent + junction, removes **all** relation rows, removes the child FK column and hidden m2o, leaves the child collection and its own field intact |
| delete conflict | incoming m2o → 409 naming `holder.field`, nothing dropped; delete holder first → 200/200 |
| items CRUD | create/read/patch/pagination (`totalPages`) /bulk delete |
| filters | `_eq`, `_in`, `_contains`, `_null`, `_nnull`, `_empty`, `_gte`, `_between`, `_or`; `?search`; invalid operator → 400 |

### CI

`backend/.github/workflows/ci.yml` — Postgres 16 service, SDK 8 + 10 (slnx needs 10, runtime is 8),
restore → build → arch walls → integration tests.

### Notes / findings

- Omitted string fields insert `NULL` (STRING has no DB default), so `_null`/`_nnull` tests pass
  explicit `null`/`""` values instead of relying on omission.
- **Found, not fixed:** `ItemsController` has no `[Authorize]` — anonymous `GET /api/v1/items/posts`
  returns 200 on the live API while `/api/v1/collections` returns 401. Item CRUD is currently open.
  Recorded in `docs/progress.md → Known Issues`; needs a product decision (public API vs. admin-only).
- The `dotnet test` run leaves no test database behind (fixture drops it, verified).
