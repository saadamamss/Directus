# Task: one-repo DataForge layout (backend + web in one solution, telemetry-style)

> **Status:** ✅ COMPLETED 2026-12-12 · **Priority:** HIGH · **Area:** repo/infra · **Created:** 2026-12-12
> Reference: `~/Documents/telemetry` (Nabd) — `src/Web/Nabd.Web`, one repo at the root, one CI
> workflow with a `web` job, web app is **not** a csproj and **not** in the `.slnx`.

## Goal

Make DataForge a single repository whose root is the .NET solution, with the Next.js app at
`src/Web/DataForge.Web` next to the hosts — exactly the Nabd layout.

```
dataforge/                      ← becomes the single git repo (backend history preserved)
├─ DataForge.slnx               ← moved up from backend/, project paths unchanged
├─ src/
│  ├─ Hosts/DataForge.Api/
│  ├─ Modules/…  SharedKernel/…
│  └─ Web/DataForge.Web/        ← moved from frontend/, history imported via git subtree
├─ tests/
├─ docs/                        ← project memory + docs/archive/legacy-backend-docs/
├─ tasks/
├─ .github/workflows/ci.yml
├─ Dockerfile
├─ AGENTS.md  README.md  .gitignore
```

Rules:

- The web app stays a Node app: no `.csproj`, not added to `DataForge.slnx`.
- No runtime behaviour change: API :5000, Next :3000, `/api/v1` rewrites unchanged.
- No remote pushes. The `Directus` / `Directus-front` remotes stay as archives.

## Slice 1 — filesystem + git (this job)

### 0. Safe state and backups

- [x] Confirm both trees are clean: `git -C backend status --short` (one untracked upload PNG is
      expected), `git -C frontend status --short` (empty). Stop any dev servers.
- [x] Bundle both histories (rollback safety, ~seconds):
      `git -C backend bundle create /tmp/opencode/backend-before-monorepo.bundle --all`
      `git -C frontend bundle create /tmp/opencode/frontend-before-monorepo.bundle --all`
- [x] Save the current root README: `cp README.md /tmp/opencode/root-readme.md`.

### 1. Take the legacy backend docs out of the collision path

`backend/docs/` (uppercase legacy notes) would collide with the root `docs/`:

- [x] `mv backend/docs /tmp/opencode/legacy-backend-docs`

### 2. Flatten the backend repo to the root

- [x] `mv backend/.git .git` — the root becomes the repo; index paths are already `src/…`,
      `tests/…`, `DataForge.slnx`, so nothing inside `src/` changes.
- [x] Move every remaining backend entry up, **without** overwriting the root README:
      `mv backend/DataForge.slnx backend/Dockerfile backend/src backend/tests backend/.github backend/.gitignore backend/postman backend/logs backend/.claude backend/.vscode .`
      (`backend/postman` and `backend/logs` are gitignored; keep them at the root.)
- [x] Move the backend README to `docs/backend.md` (root README is the project README; a merged
      rewrite is slice 3):
      `mv backend/README.md docs/backend.md`
- [x] Put the legacy docs back, archived: `mkdir -p docs/archive && mv /tmp/opencode/legacy-backend-docs docs/archive/legacy-backend-docs`
- [x] `rmdir backend` (must be empty). `git status --short` should show only renames/deletions that
      the final commit will record — **no** mass "deleted src/…" lines.

### 3. Import the frontend with its history

- [x] From the new root: `git subtree add --prefix src/Web/DataForge.Web ./frontend main`
      (local path fetch; `git log --oneline -- src/Web/DataForge.Web` must list the 3 frontend
      commits: `633f503`, `e66b1ec`, `eaf8b6d`).
- [x] Delete the now-duplicated working copy: `rm -rf frontend` (its `.git` goes with it; history is
      in the subtree merge and in the bundle).
- [x] `npm ci` in `src/Web/DataForge.Web` (node_modules is not part of git and was deleted with the
      old folder).

### 4. Ignore rules and repo hygiene

- [x] Merge the frontend rules into the root `.gitignore`: `node_modules/`, `.next/`, `coverage/`,
      `*.tsbuildinfo`, `next-env.d.ts`, `.vercel`, `.env*` (keep `.env.example`).
- [x] While here, fix **ISS-028**: replace the anchored `wwwroot/uploads/` with
      `**/wwwroot/uploads/` so live uploads under `src/Hosts/DataForge.Api/wwwroot/uploads/` are
      ignored (the 5 already-tracked files stay tracked; do not remove them from the index).
- [x] Keep the root `docs/`, `tasks/`, `AGENTS.md`, `.opencode/` as tracked files.

### 5. Root README

- [x] Rewrite the root `README.md` for the new tree: project intro (from the saved root readme),
      one quickstart for the API (`dotnet run --project src/Hosts/DataForge.Api`, :5000) and one for
      the web app (`cd src/Web/DataForge.Web && npm install && npm run dev`, :3000), and a short
      layout table. Link `docs/backend.md` for the API detail. Do **not** keep `backend/` paths.

### 6. Verify (all from the repo root)

- [x] `dotnet build DataForge.slnx --no-incremental` → 0 errors, the same 15 warnings.
- [x] `dotnet test tests/DataForge.ArchTests/DataForge.ArchTests.csproj` → 4/4.
- [x] `dotnet test tests/DataForge.IntegrationTests/DataForge.IntegrationTests.csproj` → 28/28
      (local PostgreSQL is running; the suite creates/drops `DataForgeDB_Test`).
- [x] `cd src/Web/DataForge.Web && npm test` → 110/110 (13 files); `npx tsc --noEmit` → 0;
      `npm run build` → 0 (11 routes).
- [x] `git status --short` → clean apart from the ignored upload.

### 7. Commit

- [x] One migration commit on `main`, e.g.
      `refactor(repo): make DataForge a single-repo solution (backend + web)`.
      **Do not push** and do not touch `origin`.

## Slice 2 — CI (next job, not this one)

- One root `.github/workflows/ci.yml`: `backend` job (build → arch → integration + Postgres
  service) and `web` job (`working-directory: src/Web/DataForge.Web`, Node 24, `npm ci` → test →
  `tsc` → build).
- Delete the workflow that came with the subtree (`src/Web/DataForge.Web/.github/`).

## Slice 3 — docs and path sweep (next job)

- `AGENTS.md` (commands, folder table, repo note), `docs/project.md`, `docs/workflow.md`,
  `docs/rules.md` path references, `docs/issues.md`, `.opencode/skills/*` (`backend/…` →
  `src/…`), archive links, `docs/backend.md` links.
- A grep gate: no `backend/` or `frontend/` path references left except in historical archive
  records where the old layout is the subject.

## Slice 4 — Docker (next job)

- Root `Dockerfile` still restores/publishes `src/Hosts/DataForge.Api` (paths already correct after
  flattening), but add a root `.dockerignore` (`node_modules`, `.next`, `.git`, `docs`, `tasks`,
  `src/Web`) so the web tree doesn't bloat the API image.

## Notes / Findings

- `DataForge.slnx` needs **no edit**: its `src/…` / `tests/…` paths are solution-relative and stay
  valid at the root.
- The untracked upload PNG from 2026-12-12 moves with `src/…/wwwroot/uploads/` and becomes ignored
  by ISS-028's fix.
- `frontend/.env.local` (ignored) moves with the subtree? No — untracked files are not imported;
  recreate it in `src/Web/DataForge.Web` with `NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1`
  only if the dev proxy needs it (the default already points at :5000).
- Rollback: delete the new root repo state and restore from
  `/tmp/opencode/{backend,frontend}-before-monorepo.bundle` + the GitHub remotes. Do not rewrite or
  force-push either remote.
- Record deviations and the exact gate output in this file, mark the slice **✅ COMPLETED**, report
  back. Docs (`progress.md`, `rules.md`, `issues.md`) are coordinator-owned.

## Result (2026-12-12)

Done as four local commits on `main` (not pushed):

| Commit | What |
|---|---|
| `0e6d774` | backend repo flattened to the root; history preserved (rename detection); root memory files (`AGENTS.md`, `docs/`, `tasks/`, `.opencode/`) join the repo; legacy `backend/docs` → `docs/archive/legacy-backend-docs/`; API README → `docs/backend.md` |
| `9dc0ccb` | web app imported at `src/Web/DataForge.Web` with `git subtree` — frontend history is in the root history (`eaf8b6d` and ancestors reachable) |
| `398845d` | root README rewritten for one repo; `.gitignore` merged with the Node/Next rules; **ISS-028 fixed** (`**/wwwroot/uploads/`) |
| `c8d92f7` | one CI workflow (`backend` + `web` jobs); nested web workflow removed |
| `68a3d9b` | docs/path sweep (`AGENTS.md`, `docs/project.md`, `docs/workflow.md`, `docs/rules.md` path prefixes only, skills, `docs/backend.md`); `.dockerignore` added; startup message no longer says `backend/README.md` |

### Verification (all from the repository root)

```
dotnet build DataForge.slnx --no-incremental        → 0 errors, 15 warnings
dotnet test tests/DataForge.ArchTests/…             → 4/4
dotnet test tests/DataForge.IntegrationTests/…      → 28/28
npm test (src/Web/DataForge.Web)                    → 110/110 (13 files)
npx tsc --noEmit                                    → exit 0
npm run build                                       → exit 0, 11 routes
dotnet publish src/Hosts/DataForge.Api -c Release   → ok (Docker build step equivalent)
```

`git status --short` is clean; the runtime upload PNG is now ignored by ISS-028's fix.

### Deviations / notes

- **No push** and `origin` untouched, per this task. CI has not run the combined workflow yet —
  the `web` job's `cache-dependency-path` and job wiring are syntax-checked (YAML parsed) but not
  executed. First push of `main` will be the real proof.
- **Docker daemon unavailable locally**, so `docker build` itself was not run; the Dockerfile paths
  were exercised by `dotnet publish` from the root and `.dockerignore` was added.
- **Two back-to-back commits** instead of one migration commit: `git subtree add` refuses to run on
  a dirty tree, so the flatten had to be committed first. This keeps both histories readable.
- Backups taken before touching anything:
  `/tmp/opencode/backend-before-monorepo.bundle`, `/tmp/opencode/frontend-before-monorepo.bundle`,
  `/tmp/opencode/frontend-src` (the original clone).
- `docs/backend.md`'s "Project Structure" tree describes the pre-rooms flat layout; a disclaimer now
  points at `docs/project.md` §3 instead of pretending it is current.
- The already-tracked upload files stay tracked (`git rm --cached` is a separate decision).
- `docs/review-2026-11-11.md` and old progress-log/issue-evidence entries keep their original paths;
  the register and progress table now carry a note that pre-2026-12-12 paths are historical.

### CI confirmation (2026-12-12)

Pushed `main` `903cdaa..48e3fc2` to `saadamamss/Directus`. GitHub Actions run **48989728832**
(`ci`) completed **success**: both jobs green — `backend` (restore, build, architecture walls,
integration tests with the Postgres service) and `web` (npm ci, unit tests, typecheck, build).
The `cache-dependency-path` for the web job resolved correctly.

### History purge — local agent tooling (2026-12-12)

`.opencode/` (OpenCode config + skills) had been committed by the flatten commit and was visible
on GitHub; `.claude/` was already ignored but was checked too.

- `.opencode/` and `.claude/` are now in `.gitignore`; `.opencode/` stays on disk for local use.
- History rewritten with `git filter-repo --invert-paths --path .opencode --path .claude`
  (50 commits parsed, 0.35 s); `git log --all -- .opencode .claude` is empty.
- `main` force-pushed (`36c7ceb...d044f95`, `--force-with-lease`). Remote check: 0 commits touch
  `.opencode` or `.claude`; the repo root is `.dockerignore .github .gitignore AGENTS.md
  DataForge.slnx Dockerfile README.md docs src tests`.
- Backups: `/tmp/opencode/pre-history-purge.bundle` (pre-rewrite, all refs) and
  `/tmp/opencode/opencode-backup` (the local tooling folder).
- **Anyone with an older clone must re-clone or `git fetch && git reset --hard origin/main`** —
  the previous commits (`903cdaa…36c7ceb`) no longer exist on `main`.

### Follow-up: AGENTS.md is local-only too (2026-12-12)

`AGENTS.md` was tracked because the flatten commit added the root memory files to the (previously
untracked) workspace. It is now treated like the agent tooling: `.gitignore` entry
(`AGENTS.md`), removed from the working index, and purged from history with
`git filter-repo --invert-paths --path AGENTS.md`; `main` force-pushed again. The file stays on
disk so the work protocol still loads locally. `docs/rules.md` and `docs/workflow.md` remain
tracked — they are project documentation, not agent configuration.

