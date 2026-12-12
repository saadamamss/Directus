# DataForge — Project Reference

> **The single source of truth for what DataForge is and how it works.**
> Read this before any work. Update it when the architecture changes.
> Related: [workflow.md](workflow.md) (how we work) · [progress.md](progress.md) (where we are) · [relations-flow.md](relations-flow.md) (relation engine detail)

---

## 1. Identity

**DataForge is a Directus-inspired headless CMS / no-code data platform.**

Users define their own data model through a visual admin panel — collections (tables),
fields (columns), and relations — and the backend **creates real PostgreSQL tables,
columns, and junction tables at runtime**. Content is then served through a generic
REST API with Directus-style field/relation resolution, file management, and auth.

```
┌─────────────────────┐        ┌──────────────────────┐        ┌──────────────┐
│  Admin Panel        │  HTTP  │  .NET 8 Web API      │  DDL/  │  PostgreSQL  │
│  Next.js 14         │ ─────► │  EF Core + Dapper    │ ─────► │  (data tables│
│  :3000              │  JSON  │  :5000               │ Dapper │   + metadata)│
└─────────────────────┘        └──────────────────────┘        └──────────────┘
```

**Core concept:** metadata lives in EF Core tables; actual data lives in dynamically
created tables managed via raw DDL + Dapper.

| Layer | Technology | Path |
|---|---|---|
| Frontend | Next.js 14 (App Router), React 18, TypeScript, Tailwind v4, React Query 5, Zustand, Axios, react-hook-form + zod, shadcn/Radix | `src/Web/DataForge.Web/` |
| Backend | .NET 8 **modular monolith** (rooms + Contracts + SharedKernel + thin Api host), ASP.NET Core, EF Core 8 + Dapper, ASP.NET Identity + JWT (HttpOnly cookies), Serilog, MailKit, NetArchTest | `src/` |
| Database | PostgreSQL (Npgsql) | — |

---

## 2. The Dynamic Data Model (core of everything)

**How a user's data model becomes a real database:**

```
User creates Collection ──► CollectionMeta row (metadata)      [EF Core]
                        └─► real PG table via DdlService       [raw DDL]

User creates Field ──┬─ plain type ──► real column + FieldMeta row
                     ├─ image      ──► FK column → file_metas + RelationMeta (special=file)
                     ├─ files      ──► junction table <table>_files + 2 RelationMetas
                     ├─ m2o        ──► FK column on this table + RelationMeta (+ optional O2M alias field on related collection)
                     ├─ o2m        ──► FK column on the RELATED table + hidden m2o FieldMeta there + alias field here
                     └─ m2m        ──► junction table <tableA>_<tableB> + 2 RelationMetas

Items API ──► generic CRUD on any dynamic table via QueryBuilderService (Dapper)
```

### The 5 metadata tables (room DbContexts)

| DbSet | Table | Owned by | Purpose |
|---|---|---|---|
| `CollectionMeta` | `collection_metas` | `DataModelDbContext` | One row per collection = one real PG table. `Name`, `TableName`, `Singleton`, `PrimaryKey`, `PkType` (auto-increment / string / uuid) |
| `FieldMeta` | `field_metas` | `DataModelDbContext` | Field definition per collection: `Name`, `Type` (STRING/TEXT/INTEGER/BOOLEAN/DATE/UUID/BIGINT/FLOAT/DECIMAL/ALIAS), `Special` (m2o/o2m/m2m/file/files), `Interface`, `Options` (JSON), required/hidden/readonly/unique/indexed, `SortOrder` |
| `RelationMeta` | `relation_metas` | `DataModelDbContext` | `ManyCollection`/`ManyField` (FK side) + `OneCollection`/`OneField` (PK side; OneField null ⇒ M2O). `OnDelete` default "SET NULL". Created as a **side effect of field creation**, not standalone |
| `FileMeta` | `file_metas` | `StorageDbContext` | Uploaded files: filename_disk/download, title, type, size, width/height, uploaded_by/on, FolderId, GUID pk |
| `FolderMeta` | `folders` | `StorageDbContext` | Self-referencing folder tree (`ParentId`), `SortOrder` |

Identity tables (users/roles/tokens) live in the Identity room's `IdentityDbContext`.
Each room context uses its **own migrations history table** (`__DataForge_Migrations_{Identity,Storage,DataModel}`)
and existing databases are baselined via `MigrationBaseline.EnsureAsync` at startup (probe table exists → migration recorded, not re-executed).

### Golden invariant (relations)

> **`special` = semantics (how data is stored), `interface` = UI component (how it's rendered).**
> A field with `special: m2o` has a real FK column behind it; `type: ALIAS` fields are
> virtual — they exist only in metadata and resolve through relations at query time.

Full detail per relation type: [relations-flow.md](relations-flow.md) · [relations-mindmap.md](relations-mindmap.md)

### Architecture — modular monolith ("sealed rooms", Nabd pattern)

```
dataforge/                             # one repository, one solution
├── DataForge.slnx                    # solution (11 projects + ArchTests)
├── src/
│   ├── Hosts/DataForge.Api/          # THE composition root (port 5000)
│   │   ├── Program.cs                #   all DI: room contexts + services + contracts
│   │   ├── Common/                   #   middleware (CookieToHeader, ApiKey, Logging), filters
│   │   ├── Health/ · Help/           #   host-owned system modules
│   │   └── wwwroot/uploads/          #   uploaded files
│   ├── Modules/
│   │   ├── Identity/DataForge.Identity(.Contracts)
│   │   ├── Storage/DataForge.Storage(.Contracts)
│   │   ├── DataModel/DataForge.DataModel(.Contracts)
│   │   └── Items/DataForge.Items(.Contracts)
│   ├── SharedKernel/DataForge.SharedKernel/   # ApiResponse, AppCodes, PaginatedResult,
│   │                                          # IdentifierSanitizerService, MigrationBaseline
│   └── Web/DataForge.Web/            # Next.js admin panel (port 3000, Node project)
├── tests/DataForge.ArchTests/        # NetArchTest wall enforcement (4 rules)
├── docs/ · tasks/                    # project memory
└── .github/workflows/ci.yml          # backend + web jobs
```

**Room wall rules (mechanically enforced by `tests/DataForge.ArchTests/RoomBoundaryTests.cs`):**

1. A room's **implementation** references only: itself, other rooms' **Contracts**, SharedKernel.
2. **Contracts** assemblies stay pure (SharedKernel / other Contracts / BCL only).
3. SharedKernel references **no** room assemblies.
4. Rooms never depend on the host (composition flows one way: host → rooms).

Cross-room consumption goes through wall doors:
`IDataModelReader` + `IDynamicTableStore` (DataModel.Contracts) · `IFileUrlBuilder` (Storage.Contracts).
Meta entities (`CollectionMeta`/`FieldMeta`/`RelationMeta`) live in `DataForge.DataModel.Contracts`
(namespace `DataForge.DataModel`) so Items can consume them without touching the DataModel implementation.

### Key backend files

| File | Role |
|---|---|
| `src/Hosts/DataForge.Api/Program.cs` | All wiring: Serilog, rate limits, CORS, Identity/JWT, versioning, middleware pipeline, startup migrate (per-room baselines) + seed |
| `src/Modules/DataModel/DataForge.DataModel/DataModelCache.cs` | `IMemoryCache` snapshot of collections+fields+relations (singleton); invalidated by schema writes; backs `DataModelReader` and the filter compiler |
| `src/Modules/DataModel/DataForge.DataModel/DdlService.cs` | Dynamic-schema engine: create/drop tables, add columns (type whitelist), FK columns, junction tables, reads `information_schema` |
| `src/Modules/DataModel/DataForge.DataModel/QueryBuilderService.cs` | The only place that runs SQL on dynamic tables: CRUD, filtered lists, `IN`-batched column lookups and transactional relation writes (junction replace, o2m child replace). Implements `IDynamicTableStore` (11 methods); every identifier sanitized, every value a Dapper parameter (filters via `FilterSqlGenerator`) |
| `src/SharedKernel/DataForge.SharedKernel/IdentifierSanitizerService.cs` | Snake-cases/sanitizes dynamic identifiers (SQL-injection defense for raw DDL) |
| `src/Modules/DataModel/DataForge.DataModel/FieldsService.cs` | The heart: field creation branching by interface (plain / image / files / m2o / o2m / m2m) |
| `src/Modules/Items/DataForge.Items/ItemsService.cs` | Generic items CRUD + `?fields=` depth resolution; list reads use a batched relation resolver, detail reads stay per-row. **Contains no SQL and no connection**: reads/writes (incl. m2m/o2m relation persistence) go through `IDynamicTableStore` |
| `src/Hosts/DataForge.Api/Common/Middleware/CookieToHeaderMiddleware.cs` | Translates `accessToken` cookie → `Authorization: Bearer` header |
| `tests/DataForge.ArchTests/RoomBoundaryTests.cs` | NetArchTest enforcement of the room walls |

#### Save atomicity (accepted limitation)

Relation writes are **individually atomic**: each m2m junction replace and each o2m child replace
runs one connection + one transaction (ISS-022). The item row itself is written *before* those
relation writes and is **not** part of the same transaction — if a relation statement fails after
the row commit, the client receives an error while the row's scalar columns stay updated (relations
keep their previous state). This is accepted and documented (ISS-025, 2026-12-11); a real fix needs a
unit-of-work on `IDynamicTableStore`, which is a contract redesign rather than a patch.

---

## 3. Backend — Modules & API Surface

All endpoints under **`/api/v1`**. Uniform response envelope:
`{ success, message, code, data }` (`src/SharedKernel/DataForge.SharedKernel/ApiResponse.cs`, codes in `AppCodes.cs`).

| Module | Route | Operations |
|---|---|---|
| Auth | `/auth` | register, verify-email, login, refresh, logout, change-password, forgot/reset-password, `GET me` |
| Users | `/users` | list, get, patch, delete |
| Collections | `/collections` | create (with optional initial fields), list, get, delete (drops table) |
| Fields | `/collections/{id}/fields` | create, list, all fields (`/fields`), get, reorder, update, delete (drops column + relation cleanup) |
| Relations | `/relations` | list all, get by collectionId (**read-only**) |
| Items | `/items/{collection}` | list, get, create, patch, delete one, delete bulk (ID array) |
| Folders | `/folders` | list, `/tree`, create, patch, delete, batch delete, `/{id}/ancestors` |
| Upload | `/upload` | post image/file, get file(s), move, delete; images ≤5MB, files ≤10MB → `wwwroot/uploads/{images,files}` |
| Health | `/health` | status |
| Help | `/help/field-types` | field-type catalog |

### Cross-cutting

- **Auth:** JWT access (15 min) + refresh (7 days) as **HttpOnly cookies**; body never contains tokens. Token revocation via `User.TokenVersion` increment. Account lockout supported.
- **Rate limiting:** global 100 req/min; login 5/min. **Versioning:** API versioning (v1 default). **Logging:** Serilog console + rolling file `logs/app.log`.
- **Middleware order:** CORS → RateLimiter → StaticFiles → Security headers → Logging → CookieToHeader → Auth → Controllers. Global exception filter maps errors to the envelope.
- **Startup:** per-room migrate with baseline-on-existing-DB (`MigrationBaseline.EnsureAsync`) + seed roles (Admin/User/Moderator) and `admin@starter.com` / `Admin@123456`.
- **No background jobs.** Everything is request-driven.
- Postman collections for every module: `postman/`.

---

## 4. Frontend

### Pages (`src/Web/DataForge.Web/src/app/`)

```
/login                       auth (admin login)
/(dashboard)/
  content/                   content home
  content/[collection]       items table (columns toggle, bulk delete)
  content/[collection]/[id]  dynamic item form (per-field-type renderers)
  files                      file library + folder tree (upload/move/delete)
  settings/data-model        collections & fields management
  profile, profile/password  user profile
```

`src/middleware.ts` guards: redirects to login when no `accessToken`/`refreshToken` cookie.

### Layers

| Concern | Where | Notes |
|---|---|---|
| HTTP | `src/lib/api/client.ts` + per-domain modules | Axios, `withCredentials`, unwraps `{data}` envelope, **queued 401 → `/auth/refresh` → retry** |
| Server state | `src/lib/query/hooks/` + `providers.tsx` | React Query 5, staleTime 60s |
| Client state | `src/stores/authStore.ts`, `src/stores/appStore.ts` | Zustand; appStore = **schema cache** (collections/fields/relations) + last-route persistence |
| Types | `src/types/api.ts` | mirrors backend DTOs |
| Field constants | `src/shared/constants/fieldTypes.ts` | types, interfaces, specials |
| Field creation UX | `src/features/fields/components/FieldTypeDrawer/` + `interfaces/` | Simple/Advanced modes; tabs Schema/Field/Interface/Relationship; per-interface option forms (M2o, O2m, M2m, Input, Dropdown, Color) |
| Item forms | `src/features/items/components/ItemForm/fields/` | renderers for all scalar types + Image/Files/M2O/O2M/M2M (with RelatedItemsDrawer, CreateRelatedItemDrawer) |
| Files | `src/features/files/` | FileLibraryDrawer, folder tree |
| Layout | `src/components/layout/` | IconSidebar, MenuSidebar, menuConfig, MenuContext, PageHeader |

### Deployment shape

`next.config.mjs` rewrites `/api/v1/:path*` → `API_PROXY_URL` (same-origin proxy in prod).
Frontend on Vercel, backend on Railway — env vars documented in [env-vars.md](env-vars.md).
Secrets come from the platform environment (`JwtSettings__Secret`, `MailSettings__Password`,
`ApiKey`); `StartupSecretsValidator` refuses to start outside Development/Testing while a placeholder
survives.

> **Single backend instance only.** The metadata cache (`DataModelCache`, singleton `IMemoryCache`) is
> invalidated inside the process that wrote the schema change and has a 12 h TTL. With two replicas,
> an edit on one is invisible to the other for up to 12 hours. Scale out only after cross-process
> invalidation exists (ISS-005).

---

## 5. Conventions & Invariants

1. **Response envelope** — every backend response is `{ success, message, code, data }`; response shapes documented with real samples in [api-formats.md](api-formats.md).
2. **DTO contract** — collection/field/relation payloads use the `{collection|field, meta, schema}` shape (from the completed refactor).
3. **`special` = semantics, `interface` = UI** (see §2 invariant).
4. **Identifiers are sanitized** before any DDL — never interpolate raw user input into SQL/DDL.
5. **Frontend mirrors backend DTOs** via `src/types/api.ts`; keep both in sync.
6. **Feature-folder backend**: new backend feature = new folder with `XController.cs` + `XService.cs` + `DTOs/`, registered in `Program.cs`.
7. **Frontend features** live in `src/features/<domain>/`; shared UI in `src/shared/`, API layer in `src/lib/api/`, hooks in `src/lib/query/hooks/`.
8. **Tests** — backend integration suite against a real Postgres (28 tests, `tests/DataForge.IntegrationTests`) + architecture wall tests (4); frontend Vitest/RTL (104, `npm test`). Backend CI runs `dotnet build` + both suites; frontend tests are not in CI because the frontend is not a git repo.

---

## 6. Quickstart

```bash
# API (needs PostgreSQL on localhost, db "DataForgeDB"; run from the repo root)
dotnet run --project src/Hosts/DataForge.Api   # auto-migrates on first run
# http://localhost:5000 + Swagger
# Default admin: admin@starter.com / Admin@123456
# Secrets: tracked config holds placeholders; local values live in `dotnet user-secrets`,
# deployments use env vars — see [docs/backend.md → Secrets](backend.md#secrets).

# Web admin panel (second terminal)
cd src/Web/DataForge.Web
npm install
npm run dev                                # http://localhost:3000
# dev proxy: /api/v1 → http://localhost:5000 (override with API_PROXY_URL)
```

---

## 7. Documentation Map

| File | What it is |
|---|---|
| `docs/project.md` | This file — project definition & architecture |
| `docs/workflow.md` | The system of work: file placement rules, task lifecycle, session protocol |
| `docs/progress.md` | Living status: done / in-flight / known issues / next up |
| `docs/rules.md` | Binding rules registry (auto-loaded by OpenCode) — add rules via the `add-rule` skill |
| `docs/review-2026-11-11.md` | Full codebase audit (historical snapshot) |
| `docs/relations-flow.md` | Authoritative: all 5 relation types end-to-end |
| `docs/relations-mindmap.md` | Frontend relations architecture + classification matrix |
| `docs/api-formats.md` | Real API response samples (contract source of truth) |
| `docs/env-vars.md` | Deployment environment variables |
| `docs/archive/` | Historical/completed plans (read only when auditing history) |
| `tasks/` | Active work items & implementation plans |
| `docs/backend.md`, `src/Web/DataForge.Web/README.md` | Per-app stack summaries |
| `postman/` | API playground per module |

> ⚠️ The 11 root `frontend-mindmap-*.md` files were stale (wrong stack claims) and are archived in `docs/archive/frontend-mindmaps/`.
