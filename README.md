# DataForge

A **headless CMS / no-code data platform** inspired by [Directus](https://directus.io).
Define your data model visually — collections, fields, relations — and DataForge creates
real PostgreSQL tables at runtime and serves your content through a generic REST API.

One repository, one solution: the .NET API and the Next.js admin panel live side by side.
The web app is a Node project (`package.json`), not a `.csproj` — it is not part of
`DataForge.slnx`.

| Area | Path | Stack | Runs on |
|---|---|---|---|
| API | [`src/Hosts/DataForge.Api`](src/Hosts/DataForge.Api) | .NET 8 · EF Core + Dapper · PostgreSQL · Identity/JWT cookies | http://localhost:5000 (+ Swagger) |
| Admin panel | [`src/Web/DataForge.Web`](src/Web/DataForge.Web) | Next.js 14 · React 18 · Tailwind v4 · React Query 5 · Zustand | http://localhost:3000 |
| Modules | [`src/Modules`](src/Modules) | feature-folder modules (DataModel, Identity, Items, Storage) | — |
| Shared kernel | [`src/SharedKernel`](src/SharedKernel) | cross-module contracts and helpers | — |
| Tests | [`tests`](tests) | architecture walls + integration suite | — |

## Quickstart

```bash
# 1. API — needs PostgreSQL (db: DataForgeDB); auto-migrates + seeds admin on first run
dotnet run --project src/Hosts/DataForge.Api
# admin@starter.com / Admin@123456

# 2. Admin panel (second terminal)
cd src/Web/DataForge.Web
npm install
npm run dev
# dev proxy: /api/v1 → http://localhost:5000 (override with API_PROXY_URL)
```

## Where to look

**Start here → [`docs/project.md`](docs/project.md)** — the authoritative project reference.

| Path | Purpose |
|---|---|
| `docs/` | Reference & memory: project, workflow, progress, relation engine, API formats, reviews |
| `docs/backend.md` | API-specific reference (features, endpoints, configuration) |
| `tasks/` | Active work items and implementation plans |
| `docs/archive/` | Completed / historical plans |
| `postman/` | API playground per module |

Working on the project? Read [`docs/workflow.md`](docs/workflow.md) first — it defines how we track work and memory.
