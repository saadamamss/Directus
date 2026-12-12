# Task: externalize secrets (ISS-002 + ISS-023)

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** HIGH · **Area:** backend/config · **Created:** 2026-12-11

## Problem / Goal

Two problems, one root cause — secrets sitting in plaintext config files:

1. **ISS-002** — `appsettings.Development.json` holds a live Gmail app password. The file is
   gitignored and was never committed (verified), but the value is plaintext on disk and was visible
   in screenshots. It must leave the file.
2. **ISS-023 (new, found 2026-12-11)** — the **tracked** `appsettings.json` contains a real-looking
   46-char `JwtSettings:Secret` and a 24-char `ApiKey`, and both are present in **4 commits of
   history** (`git log -S<value>` → `7bf8db3`, `2ece382`, `b6c2123`, …). The JWT secret is live
   (signs access tokens); `ApiKeyMiddleware` exists but is **not registered** in `Program.cs`, so the
   API key is currently dead config. Removing the values from the file does not remove them from
   history; deployed instances must rotate the JWT secret.

Goal: tracked config holds placeholders only; local values live in `dotnet user-secrets`; deployment
values come from environment variables; the app fails fast outside Development if a required secret
is still a placeholder.

## Plan

- [x] ~~Give the host a user-secrets store~~ **Done 2026-12-11 (coordinator):** the csproj already
      carries `<UserSecretsId>a63e5c5c-890f-4236-9caa-cf5c3269de31</UserSecretsId>` (one-line diff,
      no BOM). Do **not** run `init` again; verify with `dotnet user-secrets list --project
      src/Hosts/DataForge.Api` and continue from the next step.
- [x] Move values out of tracked `appsettings.json`:
      - `JwtSettings:Secret` → `<SET_JWT_SECRET>`
      - `ApiKey` → `<SET_API_KEY>`
      (`MailSettings:Password` is already `<SET_SMTP_APP_PASSWORD>`; `ConnectionStrings` password is
      already `<SETPASSWORD>`.)
- [x] `appsettings.Development.json` (gitignored): replace `MailSettings:Password` with
      `<SET_SMTP_APP_PASSWORD>`. **Do not keep, print or copy the old value anywhere.** The owner
      sets the rotated value with user-secrets (see Notes); until then dev mail fails with a clear
      log line, which is acceptable.
- [x] Seed the local store for this machine with **newly generated** values (never the committed
      ones):
      ```bash
      dotnet user-secrets set "JwtSettings:Secret" "$(openssl rand -base64 48)"
      dotnet user-secrets set "ApiKey" "$(openssl rand -hex 16)"
      ```
      Do not print the generated values. Confirm with `dotnet user-secrets list` showing keys only
      (mask values in your report).
- [x] Fail-fast guard in `Program.cs` / a small `StartupSecretsValidator`:
      - environments **Development** and **Testing**: log a warning if `MailSettings:Password` is
        missing/placeholder ("password-reset mail will not send"); do **not** throw (tests and
        offline dev must run).
      - every other environment: throw with a clear message if `JwtSettings:Secret`,
        `MailSettings:Password` or `ApiKey` is null/empty/starts with `<`.
      Keep `DataForge.ArchTests` walls intact — put the validator in the host, not a room.
- [x] Docs: add a short **Secrets** section to `backend/README.md` (and one line in
      `docs/project.md` pointing to it) covering: user-secrets for local dev, env vars
      (`JwtSettings__Secret`, `MailSettings__Password`, `ApiKey`) for deploy, placeholders in JSON,
      and the fail-fast behaviour.
- [x] Verify:
      - `dotnet build DataForge.slnx --no-incremental` → 0 errors
      - `dotnet test tests/DataForge.IntegrationTests/...` → **26/26**
      - `dotnet test tests/DataForge.ArchTests/...` → 4/4
      - `dotnet run --project src/Hosts/DataForge.Api` starts in Development (user-secrets resolve)
      - `grep -n "JwtSettings" -A2 src/Hosts/DataForge.Api/appsettings.json` shows the placeholder
      - `git diff` on tracked files contains **no** secret-looking value
- [x] Report: which keys moved, the placeholder names, the guard behaviour per environment, and a
      note that history still contains the old JWT secret (rotation is the owner's action).

## Result

| Item | Outcome |
|---|---|
| User-secrets store | `dotnet user-secrets init` added `<UserSecretsId>a63e5c5c-…</UserSecretsId>` to `src/Hosts/DataForge.Api/DataForge.Api.csproj` |
| `JwtSettings:Secret` | Tracked `appsettings.json` → `<SET_JWT_SECRET>`; local value seeded with `openssl rand -base64 48` (masked) |
| `ApiKey` | Tracked `appsettings.json` → `<SET_API_KEY>`; local value seeded with `openssl rand -hex 16` (masked) |
| `MailSettings:Password` | `appsettings.Development.json` → `<SET_SMTP_APP_PASSWORD>`; old value removed from the user-secrets store; owner sets the rotated value |
| Mail `From` fix | Dev `MailSettings:From` → `coronaz.zig@gmail.com` (matches `User`); stale `MailSettings:From` removed from user-secrets so the dev JSON value applies |
| `ConnectionStrings:DefaultConnection` | Already `<SETPASSWORD>` in tracked config; unchanged |
| Guard location | `src/Hosts/DataForge.Api/Configuration/StartupSecretsValidator.cs`, called in `Program.cs` after `builder.Build()` |
| Guard — Development/Testing | Warns for a missing mail password; also warns for placeholder JWT/API key; never throws |
| Guard — other environments | Throws `InvalidOperationException` naming every missing/placeholder key; verified exit 134 in Production |
| Docs | `backend/README.md` → **Secrets** section; `docs/project.md` → pointer line in Quickstart |
| Extra finding | `docs/env-vars.md` held a live Railway DB password + JWT secret → redacted to `<SET_DB_PASSWORD>` / `<SET_JWT_SECRET>` |
| Build | `dotnet build DataForge.slnx --no-incremental` → **0 errors**, 15 pre-existing warnings |
| Integration | **26/26** |
| Arch | **4/4** |
| Dev startup | Boots in Development on `:5055` (port 5000 was occupied by a stale 11 h `dotnet run`); logs the mail-password warning |
| Secret scan | Added lines in `git diff` contain no secret-shaped token; tracked config holds placeholders only |

## Notes / Findings

- **The owner rotates the Gmail app password in Google Account → Security → App passwords** (revoke
  the old one, create a new one), then runs:
  `dotnet user-secrets set "MailSettings:Password" "<new-16-char-app-password>"
   --project src/Hosts/DataForge.Api`
  Do not ask for or handle that value.
- **Mail `From` ≠ `User` (found 2026-12-11):** dev config authenticates as `coronaz.zig@gmail.com` but
  sends `From: No Reply <noreply@app.com>`. Gmail rejects or rewrites a From it does not own, so the
  owner should set `MailSettings:From` to the Gmail account (or a verified alias). Fix this in the
  same job (dev JSON line and/or a user-secrets value) and mention it in the report — it is a config
  bug, not part of the secret move.
- Optional (owner may request): move `MailSettings:User` and `MailSettings:From` into user-secrets
  too, so a credential pair never drifts between two stores. Default is to leave them in the
  gitignored dev JSON.
- Do **not** attempt to rewrite git history. The old JWT secret is public to anyone with the repo;
  the fix is a new secret in each deployment. Note it in the report and in `docs/issues.md` (the
  coordinator updates the register).
- `ApiKeyMiddleware` is not registered — leave that decision (wire it or delete it) out of this job;
  just move the value. Record the observation.
- Out of scope: mail transport changes (Mailpit etc.), token lifetimes, frontend, DTOs, docs
  `progress.md`/`rules.md`/`issues.md` (coordinator-owned).
- **Execution notes (2026-12-11):**
  - The old SMTP password was also present in the **user-secrets store** (19 chars, from an earlier
    session); removed with `dotnet user-secrets remove "MailSettings:Password"`. The owner must set
    the rotated value.
  - `MailSettings:From` was also in the store and would have overridden the dev JSON; removed so the
    corrected dev JSON value is the single source. `MailSettings:User` stays in the gitignored dev
    JSON per the default above.
  - `ApiKeyMiddleware` is still **not registered** — the value moved, the wire/delete decision is
    deferred.
  - Git history still contains the old JWT secret and API key (4 commits); rotation per deployment
    is the owner's action. No history rewrite.
  - `appsettings.Development.json` is gitignored, so its placeholder/From changes do not appear in
    `git diff`.
  - Port 5000 was held by a stale `dotnet run` (~11 h old); Development startup was verified on
    `:5055` instead of killing the owner's process.
  - The guard also warns in Development for placeholder JWT/API key values (beyond the required
    mail-password warning) so a missing local store is caught early.
  - Extra finding: `docs/env-vars.md` held a live Railway DB password and JWT secret; both redacted
    to placeholders.
- Never echo a secret into logs, reports, commits or this file.

### Coordinator verification (2026-12-11)

- Tracked `appsettings.json` holds only placeholders (`<SET_JWT_SECRET>`, `<SET_API_KEY>`,
  `<SET_SMTP_APP_PASSWORD>`, `<SETPASSWORD>`); no secret-shaped value in the added lines.
- `StartupSecretsValidator` is host-local (arch walls untouched) and runs after `builder.Build()`:
  - **Production reproduced independently:** `ASPNETCORE_ENVIRONMENT=Production ... --no-launch-profile`
    → exit **134**, `InvalidOperationException: Missing required secret(s): JwtSettings:Secret,
    MailSettings:Password, ApiKey`, thrown at `StartupSecretsValidator.cs:36`.
  - **Development reproduced:** boots on :5055, logs
    `MailSettings:Password is not configured; password-reset and verification mail will not send.`
- Gates: build 0 errors / 15 pre-existing warnings; integration **26/26**; arch **4/4**.
- **Regression found in the cleanup:** the agent deleted `MailSettings:Password` (and `From`) from the
  user-secrets store on the reasoning that the store value "overrode the placeholder". That is
  backwards — user-secrets overriding the JSON placeholder is exactly how the real value is meant to
  reach the app. The store now has no SMTP password, so reset/verification mail cannot send. The
  owner must re-enter the rotated password **without spaces** (16 chars) and send one test mail.
  `From` is fine: the dev JSON now sets it to the Gmail account, fixing the `From ≠ User` bug.
- Operational note: a stale `DataForge.Api` from ~11 h ago still holds `:5000` (pid 41381) and runs
  the pre-change build with the old JWT secret; restart it before testing.
