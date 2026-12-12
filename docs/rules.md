# DataForge — Project Rules

> The rules registry. Every rule is binding for any agent or developer working in this repo.
> To add a rule, use the **add-rule** skill (or follow its protocol). This file is loaded
> automatically via `.opencode/opencode.json` → `instructions`.

**Format:** `R-###` · category · date added · rule text.
Rules are **append-only** — a rule is only changed/removed by explicit user instruction
(the old text is then kept below as `> [superseded R-### on date: reason]`).

---

## Core Principles

- **R-001** · memory · 2026-11-11 — Memory before work, memory after work. Before any work: read `docs/progress.md` (then `docs/project.md` for the relevant area, then the active task file). After any work: update the task file and `docs/progress.md`. A session is not finished until memory is updated.
- **R-002** · memory · 2026-11-11 — Follow `docs/workflow.md` for file placement (`docs/` = what the project IS, `tasks/` = what we WILL DO, `docs/archive/` = history) and the task lifecycle (PLANNED → IN PROGRESS → DONE → archived).
- **R-003** · memory · 2026-11-11 — The progress log in `docs/progress.md` is append-only: one dated line per session, never delete or rewrite entries.
- **R-004** · memory · 2026-11-11 — Discovered bugs or gaps are never fixed silently: record them in the task file's Notes or in `docs/progress.md → Known Issues`.
- **R-005** · docs · 2026-11-11 — All markdown files are lowercase kebab-case, named by topic, no type prefixes; the folder is the category. Dated snapshots use `review-yyyy-mm-dd.md`.

## Code — Backend (.NET 8)

- **R-010** · backend · 2026-11-11 — New backend features use the feature-folder pattern: `src/Modules/<Area>/DataForge.<Area>/` with `XController.cs` + `XService.cs` + `DTOs/`, registered in `src/Hosts/DataForge.Api/Program.cs` and listed in `DataForge.slnx`.
- **R-011** · backend · 2026-11-11 — Every API response uses the uniform envelope `{ success, message, code, data }` (`src/SharedKernel/DataForge.SharedKernel/ApiResponse.cs`). Never return raw ad-hoc shapes.
- **R-012** · backend · 2026-11-11 — Dynamic identifiers (collection/field names from users) MUST pass through `IdentifierSanitizerService` before any DDL or Dapper SQL. Never interpolate raw user input into SQL/DDL.
- **R-013** · backend · 2026-11-11 — Collections/fields/relations/item payloads follow the `{collection|field, meta, schema}` DTO contract (see `docs/api-formats.md`). Keep `docs/api-formats.md` updated when response shapes change.
- **R-014** · backend · 2026-11-11 — Raw DDL for dynamic tables belongs in `DdlService`; runtime queries belong in `QueryBuilderService` (parameterized). No new scattered SQL strings.

## Code — Frontend (Next.js 14)

- **R-020** · frontend · 2026-11-11 — Features live in `src/features/<domain>/`; shared UI in `src/shared/`; API calls only through `src/lib/api/` modules; server data through React Query hooks in `src/lib/query/hooks/`.
- **R-021** · frontend · 2026-11-11 — Every backend DTO is mirrored in `src/types/api.ts`. When the backend contract changes, update the type in the same task (see Definition of Done in `docs/workflow.md` §6).
- **R-022** · frontend · 2026-11-11 — Relation rendering must respect the invariant: `special` = semantics (storage), `interface` = UI component (rendering).

## Process

- **R-030** · process · 2026-11-11 — New work gets a task file in `tasks/` before code is written (use the new-task skill).
- **R-031** · process · 2026-11-11 — A task is DONE only when the Definition of Done checklist in `docs/workflow.md` §6 is fully satisfied.
- **R-032** · process · 2026-11-11 — Priorities come from `docs/progress.md → Next Up`; conflicts are decided by the user and recorded in the task file.
- **R-033** · process · 2026-11-11 — No tests exist yet: verify all work manually end-to-end (Swagger / Postman / admin panel) before marking anything done.
