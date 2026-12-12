# Task: design-time factories stop hardcoding the DB password (ISS-014)

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** LOW · **Area:** backend · **Created:** 2026-12-11

## Problem / Goal

Three design-time factories repeated the same literal connection string, including the dev password:

```
Host=localhost;Database=DataForgeDB;Username=postgres;Password=pass1234;
```

- `src/Modules/DataModel/DataForge.DataModel/DataModelDbContextFactory.cs:16`
- `src/Modules/Identity/DataForge.Identity/IdentityDbContextFactory.cs:16`
- `src/Modules/Storage/DataForge.Storage/StorageDbContextFactory.cs:16`

`appsettings.Development.json` (gitignored) already holds the same value. Tracked code should not
carry a credential, and a room scaffold should not have to copy a literal. After the secrets work
(ISS-002/ISS-023) this was the last plaintext password in a tracked backend file.

## Plan

- [x] In **each** of the three factories, replace the literal with a resolver (identical private
      static methods in all three — there is no shared project they may reference; the arch walls
      forbid a new one, so duplication is deliberate and commented as such):

      1. environment variable `ConnectionStrings__DefaultConnection` (the standard .NET form) wins;
      2. otherwise walk **up** from `Directory.GetCurrentDirectory()` looking for
         `src/Hosts/DataForge.Api/appsettings.json`; when found, read
         `ConnectionStrings:DefaultConnection` from `appsettings.json`, then let
         `appsettings.Development.json` (if present) override it, using `System.Text.Json`
         (`JsonDocument`) — **no new NuGet dependencies**;
      3. otherwise throw `InvalidOperationException` with the exact remedy:
         `Set ConnectionStrings__DefaultConnection or run dotnet ef from inside the repository.`

- [x] Keep `MigrationsHistoryTable(...)` and the rest of each factory unchanged.
- [x] Verify the resolver works from both invocation shapes (see deviations: the literal
      `--startup-project` command cannot work — the host has no EF Design reference).
- [x] Prove the env override.
- [x] Confirm no `pass1234` literal remains: `grep -rn "pass1234" --include=*.cs src` → no hits.
- [x] Docs: one line in `backend/README.md` → Secrets.
- [x] Verify: `dotnet build DataForge.slnx --no-incremental` (0 errors, 15 warnings),
      integration **28/28**, arch **4/4**.

## Result

| Item | Outcome |
|---|---|
| `DataForge.DataModel/DataModelDbContextFactory.cs` | literal → `ResolveConnectionString()`; +`FindHostConfigDirectory`, `ReadConnectionString`, `IsUnset` (private statics, commented as deliberately duplicated) |
| `DataForge.Identity/IdentityDbContextFactory.cs` | same resolver, byte-identical helper block |
| `DataForge.Storage/StorageDbContextFactory.cs` | same resolver, byte-identical helper block |
| `backend/README.md` → Secrets | 3-line note: env var → host appsettings pair → explicit error, no literal in the factories |
| New packages | none (`System.Text.Json` is in the shared framework) |
| `MigrationsHistoryTable` / discovery | unchanged — `CreateDbContext` still only builds options for its own context |
| Build | `dotnet build DataForge.slnx --no-incremental` → **0 errors, 15 warnings** (unchanged) |
| Integration | **28/28 passed** |
| Arch walls | **4/4 passed** |
| `grep -rn "pass1234" --include=*.cs src` | **no hits** |

Evidence:

```text
# discovery — each room resolves its own context, from backend/ and from the repo root
DataForge.DataModel.DataModelDbContext
DataForge.Identity.IdentityDbContext
DataForge.Storage.StorageDbContext

# connection actually resolves (real PG): migration listed against DataForgeDB
20261111021911_InitialDataModel (Pending)

# env override — dotnet ef dbcontext info (no DB needed)
default:          Database name: DataForgeDB
env override:     Database name: DataForgeDB_EnvOverrideProbe
env placeholder:  Database name: DataForgeDB          # '<...' treated as unset → config used
```

## Notes / Findings

- **Deviation — the documented `--startup-project` invocation cannot run.** Both
  `dotnet ef dbcontext list --project … --startup-project src/Hosts/DataForge.Api` shapes fail with
  `Your startup project 'DataForge.Api' doesn't reference Microsoft.EntityFrameworkCore.Design`.
  This is pre-existing and structural: the thin host carries no EF reference at all (the Design
  package in the rooms is `PrivateAssets=all`, so it does not flow through project references).
  The error is raised before any factory executes. Verified instead with
  `dotnet ef dbcontext list --project <room>` from `backend/` **and** from the repo root; all three
  contexts are discovered. Fixing the documented command would mean adding EF Design to the host —
  that changes design-time discovery (the host would then find several contexts), which the task
  forbids, so it was left alone.
- **Deviation — the "nothing found" throw is not observable through `dotnet ef`.** The tool runs the
  design-time process with its working directory set to the room project folder, so the upward walk
  finds the host config whenever the project lives inside the repo; from `/tmp` (with an absolute
  `--project`) it still resolved `DataForgeDB`. The branch is present and reviewed, and the exact
  remedy text is in the exception message.
- `appsettings.json` (tracked) holds `Password=<SETPASSWORD>`; the `<` rule mirrors
  `StartupSecretsValidator.IsUnset` and was proven by setting the env var to a placeholder and
  watching it fall through to the dev config.
- **Out of scope, recorded:** `tests/DataForge.IntegrationTests/Infrastructure/TestDatabase.cs` still
  hardcodes the same `pass1234` admin/test connection strings. The job's grep is limited to `src`,
  and the suite depends on that throwaway database, so it was not changed.
- Local PostgreSQL 16 was inactive and starting it needs sudo; the integration suite ran against a
  throwaway user-owned cluster on `localhost:5432` (`initdb --auth=trust` in `/tmp`), which was
  stopped and deleted afterwards. No product or config file changed for this.
- Untouched as required: `appsettings.*`, migrations, `docs/progress.md`, `docs/rules.md`,
  `docs/issues.md`, frontend.

### Coordinator verification (2026-12-11)

- Read all three `ResolveConnectionString` implementations. The logic is byte-identical across the
  rooms; the only differences are the context type in `CreateDbContext` and the "deliberately
  duplicated in X and Y" comment wording. `MigrationsHistoryTable` untouched.
- `grep -rn "pass1234" --include=*.cs src` → **no hits**. `appsettings.Development.json` is
  gitignored (`.gitignore:13`), so the dev credential stays untracked.
- `dotnet build DataForge.slnx --no-incremental` → **0 errors, 15 warnings** (pre-existing set).
- Integration **28/28**, arch walls **4/4** (re-run against a fresh throwaway cluster on
  `localhost:5432`, created with `initdb --auth=trust` and deleted afterwards).
- `dotnet ef dbcontext list --project src/Modules/DataModel/DataForge.DataModel` from `backend/` and
  `... --project backend/src/Modules/Identity/DataForge.Identity` from the repo root both discovered
  their contexts.
- Env precedence proven independently: `ConnectionStrings__DefaultConnection=…DataForgeDB_EnvProbe…`
  → `dotnet ef dbcontext info` reports `Database name: DataForgeDB_EnvProbe`.
- Deviation accepted: the task's `--startup-project src/Hosts/DataForge.Api` shape is structurally
  impossible (host has no EF Design reference) and predates this job; per-room discovery is the
  working shape.
