# Task: Modular Monolith Migration

> **Status:** DONE · **Priority:** HIGH · **Area:** backend · **Created:** 2026-11-11

> ✅ COMPLETED 2026-11-11

## Problem / Goal

The backend is a single flat ASP.NET project with feature folders. The decision was made
(session of 2026-11-11) to restructure it as a **modular monolith** — the "sealed rooms"
pattern proven in the Nabd project (`~/Documents/telemetry`):

- code organized **by business subdomain** (rooms), not by technical layer
- rooms communicate **only through `.Contracts` assemblies** (the only wall door)
- boundaries enforced by **architecture tests that fail the build** (NetArchTest)
- a thin **Api host** as composition root + **SharedKernel** for shared primitives

**Hard constraint: ZERO API contract changes.** Routes, payloads, and behavior stay
identical — the frontend must not need any change.

## Target Structure

```
backend/
├── DataForge.sln
└── src/
    ├── Hosts/DataForge.Api/                     # Program.cs, middleware, rate limiting, Swagger
    ├── SharedKernel/DataForge.SharedKernel/     # ApiResponse<T>, AppCodes, PaginatedResult
    ├── Modules/
    │   ├── Identity/                            # auth, users, roles, mail tokens
    │   │   ├── DataForge.Identity/
    │   │   └── DataForge.Identity.Contracts/
    │   ├── DataModel/                           # collections, fields, relations + DDL/query engine
    │   │   ├── DataForge.DataModel/
    │   │   └── DataForge.DataModel.Contracts/
    │   ├── Items/                               # runtime CRUD on dynamic tables
    │   │   ├── DataForge.Items/
    │   │   └── DataForge.Items.Contracts/
    │   └── Storage/                             # upload, files, folders
    │       ├── DataForge.Storage/
    │       └── DataForge.Storage.Contracts/
    └── tests/DataForge.ArchTests/               # NetArchTest wall enforcement
```

**Dependency rule (enforced):** room implementations reference only — own assembly,
`SharedKernel`, other rooms' **Contracts**. Contracts reference only `SharedKernel`.
`Api` references everything; nothing references `Api`.

## Room Mapping (current → target)

| Current | Target |
|---|---|
| `Common/Models` (ApiResponse, AppCodes, PaginatedResult) | `SharedKernel` |
| `Auth/`, `Users/`, ASP.NET Identity setup | `Identity` |
| `Mail/` | `Identity` (used for verify/reset) — revisit if other rooms need mail |
| `Upload/`, `Folders/`, `FileMeta`, `FolderMeta` | `Storage` |
| `Collections/`, `Fields/`, `Relations/`, `Data/` meta entities, `Common/DDL`, `Common/Sanitizer`, `Common/QueryBuilder` | `DataModel` |
| `Items/` | `Items` |
| `Health/`, `Help/` | `Api` host (simple, no business logic) |
| `Program.cs`, middleware, filters, rate limiting, config binding | `Api` host |
| `Config/AppSettings.cs` | split: settings DTOs with their rooms, composition binding in `Api` |

## Known Technical Risks (read before starting)

1. **DbContext split** — `AppDbContext` merges `IdentityDbContext` + meta tables. Must be
   split into per-room contexts (Identity context in `Identity`, meta context in
   `DataModel`) with **per-room migrations run in a fixed order** at startup. Highest-risk item.
2. **Cross-room data needs** — `ItemsService` needs field metadata (DataModel) and file URL
   enrichment (Storage). Solution: read-model contracts in `DataModel.Contracts` /
   `Storage.Contracts`; Items must not touch other rooms' implementation.
3. **`wwwroot/uploads`** — static files served by the host; storage paths move to
   `Storage` config, serving stays in `Api`.
4. **Seeder split** — `DbSeedr` (roles, admin user) moves to `Identity`; must run after
   Identity migrations only.

## Plan

- [x] **P0 — Pre-flight:** create git branch `refactor/modular-monolith`; baseline smoke list of all endpoints (Swagger/Postman) to compare against after each phase
- [x] **P1 — Skeleton:** new sln + all project folders with correct references; empty classes to make it compile; original project untouched and still runnable
- [x] **P2 — SharedKernel:** move ApiResponse, AppCodes, PaginatedResult; old project references it (both compile)
- [x] **P3 — Identity room:** move Auth, Users, Identity DbContext + its migrations, seeder, mail; wire into host; verify auth endpoints against baseline
- [x] **P4 — Storage room:** move Upload, Folders, file/folder entities + migrations; verify upload/file/folder endpoints
- [x] **P5 — DataModel room:** move Collections, Fields, Relations, meta entities + migrations, DdlService, IdentifierSanitizerService, QueryBuilderService; define Contracts (collection/field/relation read models, dynamic-table gateway); verify data-model endpoints
- [x] **P6 — Items room:** move Items service/controller; consume DataModel.Contracts + Storage.Contracts only; verify items endpoints incl. relation resolution depth syntax
- [x] **P7 — Cutover:** move Program.cs composition to `Hosts/DataForge.Api`; middleware, rate limiting, Serilog, Swagger, appsettings; delete old structure; update Dockerfile
- [x] **P8 — ArchTests:** NetArchTest rules — walls (rooms↔Contracts only), Contracts purity, host-only composition; run in CI-style script or as part of test project
- [x] **P9 — Final verification:** full endpoint smoke pass vs P0 baseline; `docs/project.md` §3 architecture section rewritten; task marked DONE and archived

## Conventions during migration

- One phase = one commit; never move two rooms at once.
- After every phase: build + Swagger smoke check of affected endpoints (R-033).
- Routes/payloads unchanged at all times (hard constraint above).
- `docs/project.md` architecture sections are only rewritten at P9 (avoid doc churn mid-flight).

## Notes / Findings

- **2026-11-11 — P0+P1 done (commit d97e1e7).** Branch `refactor/modular-monolith` created; legacy build green.
  Baseline (static, from controllers — full smoke run needs Postgres running): 43 endpoints / 10 controllers
  → auth 9, collections 4, fields 7, folders 7, health 1, help 1, items 6, relations 2, upload 7, users 4.
  New `DataForge.slnx` created (SDK 10 defaults to slnx — same format as Nabd); legacy renamed `DataForge.Legacy.sln`.
  11 projects, references wired to the dependency rules, `Directory.Build.props` in `src/` + `tests/`,
  room markers added, new solution builds **0 errors / 0 warnings**. Legacy project untouched and runnable.
  Note: legacy build has 14 warnings incl. EF1002 (interpolated DDL SQL) — acceptable, identifiers sanitized (R-012).
- **2026-11-11 — P2 done (commit 3614603).** ApiResponse/AppCodes/PaginatedResult moved to
  `DataForge.SharedKernel` namespace; all 17 legacy consumers updated via sed; legacy project
  references the SharedKernel project. Gotcha hit & fixed: legacy csproj's recursive `**/*.cs`
  glob pulled in `src/**` files → added `<Compile Remove="src/**/*.cs;tests/**/*.cs">` to
  legacy csproj (temporary until P7 cutover). Both builds green; 0 leftover old-namespace refs.
- **2026-11-11 — P3 done (commits 2ece382, f34a57b).** Identity room complete:
  - Moved: AuthController/AuthService/DTOs, User, UsersController/UsersService/DTOs, MailService, DbSeedr→IdentitySeeder. All in namespace `DataForge.Identity`.
  - Room owns: `IdentitySettings.cs` (AppSettings/JwtSettings/MailSettings copies — legacy Config deleted), `IdentityDbContext` (identity tables only, history table `__DataForge_Migrations_Identity`), design-time factory, migration `20261111015832_InitialIdentity` (identity tables only ✓).
  - SharedKernel gained `MigrationBaseline.EnsureAsync` (provider-agnostic; baselines existing DBs by recording the migration as applied, fresh DBs migrate normally). Needs EF Relational package in SharedKernel (accepted).
  - **New host is now the app**: `src/Hosts/DataForge.Api/Program.cs` = composition root (Serilog, rate limits, CORS, JWT, Identity on room context, controllers from legacy + Identity assemblies, wwwroot auto-resolved by walking up to legacy wwwroot, port 5000 via launchSettings). Legacy Program.cs gutted to a stub; legacy csproj is now `OutputType=Library`; legacy keeps Collections/Fields/Items/Relations/Folders/Upload/Help/Health/Common/Data/Migrations. `Config/` deleted from legacy (host + room own settings now).
  - Unused `AutoMapper 14` removed (high-severity vuln, zero usages).
  - Verification: full sln builds 0 errors; all 10 controllers confirmed present in the assemblies the host loads (8 legacy + 2 Identity). **Runtime smoke deferred** — Postgres not running in this environment and start requires sudo; next session should run `dotnet run --project src/Hosts/DataForge.Api` with DB up and smoke-test the 9 auth + 4 users endpoints vs baseline.
  - Migration safety note: on the existing dev DB, first run of the new host will baseline `__DataForge_Migrations_Identity` (users table exists → InitialIdentity recorded, not executed). Fresh DBs migrate normally.
- **2026-11-11 — P4 done (commit 4fd068e).** Storage room complete:
  - Moved: FileMeta, FolderMeta, UploadController/UploadService, FoldersController/FoldersService, FolderDto → namespace `DataForge.Storage` (flat).
  - Room owns `StorageDbContext` (file_metas + folders with FK SetNull, history table `__DataForge_Migrations_Storage`) + design-time factory + migration `20261111020933_InitialStorage` (file_metas + folders + FK only ✓).
  - Services retargeted from AppDbContext to StorageDbContext; missing ASP.NET usings added (classlib has no Web implicit usings — recurring gotcha: `Microsoft.AspNetCore.Http/Hosting`, `Microsoft.Extensions.Logging`, `Microsoft.Extensions.DependencyInjection`).
  - Legacy: Upload/Folders deleted; `AppDbContext` trimmed to meta entities only (snapshot mismatch irrelevant — no more legacy migrations will be added; MigrateAsync only checks history IDs); transitional reference legacy→Storage added for historical migration Designer files.
  - Host: StorageDbContext registered, UploadService/FoldersService + controllers from Storage assembly, startup baselines Storage (probe `file_metas`).
  - `ItemsService` confirmed Dapper-only (no EF deps on file/folder entities; URL building stays string-based for now — Storage.Contracts stays a marker until Items room needs it at P6).
  - Builds 0 errors; 10 controllers confirmed (6 legacy + 2 Identity + 2 Storage). Runtime smoke still pending (Postgres down).
- **2026-11-11 — P5 done (commit 2c8bd4c).** DataModel room complete — the largest move:
  - Moved: CollectionMeta/CollectionService/CollectionController, FieldMeta/FieldsService/FieldsController, RelationMeta/RelationsService/RelationsController, all DTOs, **DdlService** (480 lines), **QueryBuilderService** (194, +Dapper package), **IdentifierSanitizerService** — all namespace `DataForge.DataModel` (flat).
  - Room owns `DataModelDbContext` (collection_metas/field_metas/relation_metas only) + factory + migration `20261111021911_InitialDataModel` ✓; services retargeted AppDbContext→DataModelDbContext; DdlService had namespace-qualified `Fields.FieldType` refs unqualified.
  - Contracts deferred to P6 as planned (Items still in legacy reads metas via legacy AppDbContext — transitional legacy→DataModel reference; legacy AppDbContext keeps meta DbSets pointing at room entities, identity mapping retained for fresh-DB creation until P7).
  - Legacy now holds ONLY: Items/, Health/, Help/, Common (Filters/Middleware/Extentions), Data/AppDbContext+Migrations. Usings updated in ItemsService/ItemsController/Help*.
  - Host: DataModelDbContext registered; room services (Ddl/QueryBuilder/Sanitizer/Collections/Fields/Relations); controllers from DataModel assembly; startup baselines DataModel (probe `collection_metas`).
  - Builds 0 errors; 10 controllers across 4 assemblies (3 legacy + 7 rooms). Runtime smoke still pending.
- **2026-11-11 — P6 done (commit 1f97611).** Items room complete — final room move, real Contracts established:
  - **Entities-as-contracts:** CollectionMeta/FieldMeta (+FieldType/FieldTypeSchema)/RelationMeta moved to `DataForge.DataModel.Contracts` (namespace kept `DataForge.DataModel` — zero churn for consumers).
  - **IdentifierSanitizerService → SharedKernel** (ns `DataForge.SharedKernel`) — both DataModel and Items need it; DataModel room files got `using DataForge.SharedKernel;`.
  - **Wall doors defined + implemented:**
    - `IDataModelReader` (meta reads) → `DataModelReader` in DataModel impl.
    - `IDynamicTableStore` (dynamic-table CRUD) → `QueryBuilderService` implements it (no signature changes needed).
    - `IFileUrlBuilder.BuildUrl(filenameDisk)` → `FileUrlBuilder` in Storage impl (`/uploads/images/{filenameDisk}` — exact prior behavior).
  - Items moved to `src/Modules/Items/DataForge.Items/` (namespace already `DataForge.Items`). ItemsService ctor now `(IDynamicTableStore, IDataModelReader, IdentifierSanitizerService, IFileUrlBuilder, IConfiguration)`; all 9 `_db.RelationMetas/CollectionMetas` EF queries replaced with reader calls (field-set filtering for m2m/o2m maps done in-memory after reader fetch — same semantics); `EnrichFileMetaWithUrl` now instance method via `_fileUrls.BuildUrl`; direct Npgsql junction writes/reads unchanged (documented, sanitizer-covered). ItemsController uses `IDataModelReader.FindCollectionByNameAsync` (fields ordered by SortOrder — same as before).
  - Items csproj wall: references ONLY own Contracts + DataModel.Contracts + Storage.Contracts + SharedKernel (+Dapper/Npgsql + Web FrameworkReference). **Cannot see room implementations.**
  - Host: registers `IDynamicTableStore`→QueryBuilderService, `IDataModelReader`→DataModelReader, `IFileUrlBuilder`→FileUrlBuilder, ItemsService; `AddApplicationPart(ItemsModule)`. Legacy now serves only Health/Help (+ host infra Common/Data).
  - Builds 0 errors; **10 controllers verified** (2 legacy + 8 rooms). Legacy = Health, Help, Common, Data/AppDbContext+Migrations only.
  - Note: `LoadM2mJunctionMap` partner-relations fetch restructured to per-junction-table reader calls (same result set; query-count pattern unchanged — N+1 perf task still deferred).
- **2026-11-11 — P7 done (commit b6c2123).** Cutover — legacy project DELETED:
  - **Migration safety verified first:** legacy `20260528210135_InitialCreateMigration` delta is EMPTY (0 operations); the only schema is `20260526151518_InitialCreate` (12 tables) — every table covered by room migrations (Identity 7, Storage 2, DataModel 3). Fresh DBs get everything from room migrations; existing DBs baselined via probes.
  - Moved to host: Health/, Help/, Common/ (Filters/Middleware/Extentions, namespaces kept `DataForge.Common.*`/`DataForge.Health`/`DataForge.Help` — zero churn, host is Web SDK so its controllers are auto-discovered; removed `AddApplicationPart(LegacyHost)`).
  - `HealthController`: AppDbContext → `DataModelDbContext` (identical `SELECT 1` ping; any room context shares the same database).
  - **wwwroot moved to host** (`src/Hosts/DataForge.Api/wwwroot` — files untracked/gitignored, plain mv); deleted the transitional `FindWwwRoot` content-root walk hack (host's own WebRootPath now resolves naturally).
  - Deleted: `DataForge.csproj`, `Program.cs` (LegacyHost stub), `Data/` (AppDbContext), `Migrations/`, legacy `Properties/`, root appsettings (+ untracked `appsettings.Development.json` with SMTP creds — host's copy is identical), `DataForge.Legacy.sln`, `DotnetStarterKit.http`; empty dirs (Auth/Users/Mail/Folders/Upload remnants) removed.
  - Host: legacy AppDbContext registration + startup `MigrateAsync` removed; transitional csproj reference removed.
  - **Dockerfile updated** to publish `src/Hosts/DataForge.Api/DataForge.Api.csproj` + run `DataForge.Api.dll` (was legacy `DataForge.dll`).
  - Builds 0 errors; 10 controllers across 5 assemblies (2 host + 8 rooms). `backend/` root now contains only slnx, Dockerfile, docs, src, tests (+ postman/logs/README/repomix).
  - Remaining root files NOT touched: Dockerfile (updated), README.md, repomix.*, logs/, postman/ — repo-level docs/tools, out of migration scope.
- **2026-11-11 — P8 done (commit 24fb922).** Architecture tests (NetArchTest.Rules 1.3.2, adapted from Nabd `RoomBoundaryTests.cs`):
  - `tests/DataForge.ArchTests/RoomBoundaryTests.cs` — 4 tests, ALL GREEN:
    1. Room impl assemblies reference only: own assembly + any `*.Contracts` + SharedKernel (any other `DataForge.*` ref = breach; third-party packages exempt).
    2. Contracts assemblies reference only: SharedKernel, other Contracts, BCL (System/Microsoft/netstandard).
    3. SharedKernel references no `DataForge.*` assemblies at all.
    4. NetArchTest type-level: room types never depend on `DataForge.Api` namespace (no upward deps).
  - Verified walls at csproj level pre-test: Identity impl → own Contracts + SharedKernel only; Storage impl → own Contracts + SharedKernel; DataModel impl → own Contracts + SharedKernel; Items impl → own + DataModel.Contracts + Storage.Contracts + SharedKernel.
  - Test project already had full ProjectReference set from P1 (incl. host) — no csproj changes needed beyond the NetArchTest package; UnitTest1.cs placeholder deleted.
  - Build warnings noted (pre-existing, not introduced by migration): EF1002 x3 in DdlService (sanitizer-covered interpolation, documented), CS8619/CS8604 nullability, CS0105 duplicate usings in FoldersService/HelpController/HelpService — cleanup candidates post-migration.
- **2026-11-11 — P9 done → TASK COMPLETE.** Final verification + docs:
  - Endpoint inventory vs P0 baseline: **10 controllers, 48 endpoints, route-for-route identical** (auth 9, users 4, collections 4, fields 7, relations 2, items 6, folders 7, upload 7, health 1, help 1). Correction: the P0 note labeled this "43 endpoints" — the per-controller breakdown recorded at P0 sums to 48; today's count matches that breakdown exactly, so the API surface is verified unchanged against the same per-controller numbers.
  - Final state: solution builds **0 errors / 23 warnings** (pre-existing); arch tests **4/4 green**; 10 route bases present (`api/v1/{auth,users,collections,relations,items,folders,upload,health,help}` + nested field routes).
  - `docs/project.md` rewritten: modular-monolith structure (rooms/Contracts/SharedKernel/host tree), room-owned DbContext table, wall rules + wall doors, updated key-file paths, startup baseline behavior; AGENTS.md commands updated (`dotnet run --project src/Hosts/DataForge.Api`).
  - **Runtime smoke remains PENDING (needs Postgres running)** — deliberately NOT marked as done; the only DoD item not satisfied. First run of the new host will baseline the three room migration histories on the existing DB (probes: users / file_metas / collection_metas) — see P3 note. Track in Known Issues until verified.

> ✅ **2026-12-10 — runtime smoke PASSED.** Live boot against DataForgeDB: 3 room contexts up-to-date (baseline path), admin login + cookie auth, all controllers responding, full DDL+CRUD lifecycle on scratch collection, relation depth `?fields=*.*` (file URL / m2o / m2m), zero runtime errors. DoD now fully satisfied.

- Decision context: user's own reference project `~/Documents/telemetry` (Nabd, .NET 10)
  uses this exact pattern — rooms + contracts + `tests/Nabd.ArchTests/RoomBoundaryTests.cs`
  (assembly-reference-based walls). Reuse its test approach as the template.
- Performance work (metadata caching, batch relation resolution) deliberately deferred to
  AFTER this migration to avoid refactoring the same code twice.
- `backend/` has its own git repo — branch work happens there.
