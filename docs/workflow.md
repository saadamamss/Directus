# DataForge — Work System

> **How we work on this project.** This is the operating system for every session —
> human or AI agent. No work starts before reading the memory files; no work ends
> before updating them.

---

## 1. The Principle

> **Memory before work, memory after work.**
> The project state lives in files, not in anyone's head. Any session (tomorrow's you,
> a new developer, or a fresh AI agent) must be able to resume exactly where we left
> off by reading 3 files in order.

**The 3 memory files (read in this order):**

| # | File | Question it answers |
|---|---|---|
| 1 | [`docs/project.md`](project.md) | What is this project and how is it built? |
| 2 | [`docs/progress.md`](progress.md) | Where are we now — what's done, what's broken, what's next? |
| 3 | The relevant file in `tasks/` | What exactly am I working on right now? |

---

## 2. File Placement Rules

Every markdown file has exactly one home. Never scatter `.md` files in the root.

| Location | Contains | Examples |
|---|---|---|
| **Root** | Entry point only | `README.md` (index + quickstart) |
| **`docs/`** | Timeless reference + memory | `project.md`, `workflow.md`, `progress.md`, `relations-flow.md`, `api-formats.md`, `env-vars.md`, dated reviews `review-yyyy-mm-dd.md` |
| **`tasks/`** | Actionable, not-yet-done work | `filters-api.md`, `m2o-flow-fixes.md`, `field-tree-lazy.md`, one file per task |
| **`docs/archive/`** | Completed or abandoned plans | anything moved here is historical — never the basis of new work |

**Lifecycle of a plan file:** created in `tasks/` → when fully implemented, add
`> ✅ COMPLETED <date>` at the top and move to `docs/archive/`.

**Rule of thumb:** if a document describes *what the project is* → `docs/`.
If it describes *something we still need to do* → `tasks/`.

**Naming standard (all `.md` files):**
- Always **lowercase kebab-case**: `some-name.md`. Never UPPER, snake_case, or mixed.
- **No type prefixes** — the folder is the category (`docs/`, `tasks/`, `docs/archive/`).
- Name by **topic**, short and descriptive: `filters-api.md`, `relations-flow.md`.
- Dated snapshots use a date suffix: `review-yyyy-mm-dd.md`.
- Never rename an active task file mid-work; if a better name exists, rename *before* starting it.

---

## 3. Task Lifecycle

Each task in `tasks/` follows this state machine (stated in the file header):

```
PLANNED → IN PROGRESS → DONE → archived
```

**Task file template** (used for every new task):

```markdown
# Task: <short title>

- **Status:** PLANNED | IN PROGRESS | DONE
- **Priority:** HIGH | MEDIUM | LOW
- **Created:** YYYY-MM-DD
- **Area:** backend | frontend | docs | infra

## Problem / Goal
<why this matters, 1–3 sentences>

## Plan
- [ ] step 1
- [ ] step 2

## Notes / Findings
<discovered during work — decisions, gotchas, file paths touched>
```

- Mark checkbox `- [x]` as steps complete; update **Status** at the top.
- One task = one file. Big initiatives get a file with a checklist broken into small steps.
- When DONE: write a one-line completion note under **Notes**, move file to `docs/archive/`, and add the line to `progress.md`.

---

## 4. Session Protocol

### 4.1 Session start (before any code)

1. Read `docs/progress.md` — current status and active task.
2. Read `docs/project.md` only for the sections relevant to today's area (it's the reference; skim what you need).
3. Open the active task file in `tasks/` (or create one if starting new work).
4. Confirm with the user what today's goal is.

### 4.2 Session end (before closing)

1. **Update the task file** — check off steps, update Status, add findings.
2. **Update `docs/progress.md`** — move items between sections, add dated entry to the log.
3. **Update `docs/project.md` only if architecture changed** (new module, changed API, new convention). Do not log routine work there.
4. State clearly to the user: what was done, what's left, what's next.

> A session is not finished until memory is updated. **Undocumented work = lost work.**

### 4.3 Mid-session rules

- Discovered a bug or gap while working? → don't fix silently: add it to `progress.md → Known Issues` or create a small task file.
- Made a design decision? → record it in the task's **Notes** (and in `project.md` if it's an architecture-level convention).
- Broke something that works? → note it in the task file before touching anything else.

---

## 5. Progress Log Format (`docs/progress.md`)

`progress.md` has fixed sections and one append-only log:

```markdown
## Current Status      ← one-glance snapshot (keep short)
## Completed           ← milestone table (append rows)
## In Flight           ← active tasks with % + what's next
## Known Issues        ← discovered-but-not-fixed bugs/gaps
## Next Up             ← prioritized queue
## Log                 ← append-only, one dated line per session
```

Log line format: `- YYYY-MM-DD — <area>: <what happened> (task file / commit ref)`
**Never delete or rewrite log entries — only append.**

---

## 6. Definition of Done (any task)

A task is DONE only when **all** are true:

- [ ] Code works end-to-end (manually verified via Swagger / Postman / admin panel — until we add tests)
- [ ] Backend API changes reflected in `src/Web/DataForge.Web/src/types/api.ts` + Postman collection if significant
- [ ] `docs/project.md` updated if architecture/conventions changed
- [ ] Task file marked DONE with completion note
- [ ] `docs/progress.md` updated (status + log entry)
- [ ] No new "known issues" left unrecorded

---

## 7. Working Conventions

- **Backend:** feature-folder pattern — new feature = folder with `XController.cs` + `XService.cs` + `DTOs/`, registered in `Program.cs`. All responses use the `{success, message, code, data}` envelope. All dynamic identifiers pass through `IdentifierSanitizerService` before DDL.
- **Frontend:** features in `src/features/<domain>/`, API layer in `src/lib/api/`, React Query hooks in `src/lib/query/hooks/`, shared UI in `src/shared/`. Mirror every backend DTO in `src/types/api.ts`.
- **Docs:** write for a reader with zero context. Prefer tables and file paths over prose. Date every snapshot.
- **No silent changes:** anything that surprises the next reader gets a doc note.

---

## 8. Priority Order (agreed working order)

1. `tasks/` items marked HIGH in `progress.md → Next Up`
2. `progress.md → Known Issues` that block current work
3. Everything else

When priorities conflict, user decides; the decision gets recorded in the task file.
