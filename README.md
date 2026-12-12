# DataForge

A **headless CMS / no-code data platform** inspired by [Directus](https://directus.io).
Define your data model visually — collections, fields, relations — and DataForge creates
real PostgreSQL tables at runtime and serves your content through a generic REST API.

| Repo area | Stack | Runs on |
|---|---|---|
| [`frontend/`](frontend) | Next.js 14 · React 18 · Tailwind v4 · React Query 5 · Zustand | http://localhost:3000 |
| [`backend/`](backend) | .NET 8 · EF Core + Dapper · PostgreSQL · Identity/JWT cookies | http://localhost:5000 (+ Swagger) |

## Quickstart

```bash
# 1. Backend — needs PostgreSQL (db: DataForgeDB); auto-migrates + seeds admin on first run
cd backend && dotnet run
# admin@starter.com / Admin@123456

# 2. Frontend
cd frontend && npm install && npm run dev
# .env.local → NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
```

## Where to look

**Start here → [`docs/project.md`](docs/project.md)** — the authoritative project reference.

| Path | Purpose |
|---|---|
| `docs/` | Reference & memory: PROJECT, WORKFLOW, PROGRESS, relation engine, API formats, reviews |
| `tasks/` | Active work items and implementation plans |
| `docs/archive/` | Completed / historical plans |
| `backend/postman/` | API playground per module |

Working on the project? Read [`docs/workflow.md`](docs/workflow.md) first — it defines how we track work and memory.
