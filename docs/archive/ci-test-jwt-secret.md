# Task: make the integration suite supply its own JWT signing secret (CI is red)

> **Status:** ✅ COMPLETED 2026-12-12 · **Priority:** HIGH · **Area:** backend/CI · **Created:** 2026-12-12

## Problem / Goal

GitHub Actions run **48974371435** (`backend-ci`, commit `3e7b7d4`) fails the integration step with
**28/28 failed** in ~3.8 s. Every failure has the same cause:

```
[12:30:54 WRN] JwtSettings:Secret is not configured; the app may fail when it is used.
[12:30:56 ERR] Unhandled exception
System.ArgumentOutOfRangeException: IDX10720: Unable to create KeyedHashAlgorithm for algorithm
'HS256', the key size must be greater than: '256' bits, key has '128' bits. (Parameter 'keyBytes')
   at DataForge.Identity.AuthService.GenerateAccessToken(...)
   at DataForge.Identity.AuthService.LoginAsync(...)
POST /api/v1/auth/login 400
```

`ApiFixture.InitializeAsync` logs in **once** (`ApiFixture.cs:60`); when that throws, the collection
fixture fails and all 28 tests in the `api` collection report failure — including
`Health_endpoint_is_public_and_healthy`.

Why it happens:

- CI has no `dotnet user-secrets`; `JwtSettings:Secret` resolves to the tracked placeholder in
  `appsettings.json`: `<SET_JWT_SECRET>` — exactly **16 chars = 128 bits**, matching the error.
- `StartupSecretsValidator` only *warns* in Development/Testing, so the host boots and the failure
  surfaces at login time instead of startup.
- Locally the suite is green only because the developer's user-secrets hold a valid ≥256-bit secret.

This is a regression from the secrets externalization (`75cc9bd`): the tests assumed the old tracked
secret. They are not self-contained.

Goal: the integration suite passes in CI (and on a machine with **no** user-secrets) without adding a
real secret anywhere.

## Plan

- [ ] In `tests/DataForge.IntegrationTests/Infrastructure/ApiFixture.cs`, add two entries to the
      existing in-memory configuration dictionary (the one that already overrides
      `ConnectionStrings:DefaultConnection`):
      - `["JwtSettings:Secret"] = "integration-tests-only-signing-secret-32-bytes-minimum"` — a
        clearly fake, ≥32-character test constant (HS256 needs ≥256 bits / 32 bytes).
      - `["ApiKey"] = "integration-tests-only-api-key"` — removes the third startup warning and
        covers any key-gated endpoint.
      Do **not** touch the connection-string entries or `TestDatabase`.
- [ ] In `backend/.github/workflows/ci.yml`, on the integration-test step, set the same values as
      env vars (`JwtSettings__Secret`, `ApiKey`) so the requirement is documented at the workflow
      level and the startup warnings disappear from CI logs. Keep the value obviously test-only.
- [ ] (Optional, only if trivial) In `StartupSecretsValidator`, treat a secret *shorter than 32
      bytes* as unset so Production fails fast with a named error instead of a login-time 400.
      If done, say so in the Result; if not, note it as a follow-up — do not let it grow the job.

## Verification

Local PostgreSQL is down; use the throwaway-cluster trick (user-owned, no sudo):

```bash
export PATH=/usr/lib/postgresql/16/bin:$PATH
initdb -D /tmp/opencode/pgdata-ci -U postgres --auth=trust
pg_ctl -D /tmp/opencode/pgdata-ci -o "-p 5432 -k /tmp/opencode" -l /tmp/opencode/pg.log start
```

**Reproduce the CI failure before the fix** (env vars override user-secrets, so this simulates CI):

```bash
cd backend
JwtSettings__Secret='<SET_JWT_SECRET>' dotnet test tests/DataForge.IntegrationTests/DataForge.IntegrationTests.csproj
# expect: 28/28 failed, IDX10720 "key has '128' bits"
```

Then apply the fix and re-run the **same** command:

```bash
JwtSettings__Secret='<SET_JWT_SECRET>' dotnet test tests/DataForge.IntegrationTests/DataForge.IntegrationTests.csproj
# expect: 28/28 passed  (proves the fixture's own value wins over the environment)
```

Also run the normal gates:

- `dotnet test tests/DataForge.IntegrationTests/...` → **28/28**
- `dotnet test tests/DataForge.ArchTests/...` → **4/4**
- `dotnet build DataForge.slnx --no-incremental` → 0 errors, the same 15 warnings

Stop and delete the throwaway cluster afterwards (`pg_ctl ... stop`, `rm -rf /tmp/opencode/pgdata-ci`).

## Notes / Findings

- Root cause is **not** the connection string, migrations or Postgres: the log shows Identity
  migrations and the seeded `users` query running against `DataForgeDB_Test` before the login fails.
- The fixture already sets `ConnectionStrings__DefaultConnection` via both
  `Environment.SetEnvironmentVariable` and `ConfigureAppConfiguration`, and that override works in
  CI — use the same mechanism for the JWT values. The in-memory source is added last, so it also
  beats the env var used by the repro command.
- Do not commit any real secret, do not read/write `dotnet user-secrets`, do not weaken
  `StartupSecretsValidator` for Production, and do not hardcode the test secret in product code.
- `MailSettings:Password` can stay unset — mail is not exercised; its warning is expected.
- Out of scope: frontend, docs (`progress.md`, `rules.md`, `issues.md` are coordinator-owned).
- Record deviations and the exact command output for both runs in this file, mark it
  **✅ COMPLETED**, and report back.

## Result

- `ApiFixture` now supplies its own test-only `JwtSettings:Secret` (54 chars / 432 bits) and
  `ApiKey`, **and** sets them as process environment variables before the host is built. The env
  vars are required because `Program.cs:117` reads `JwtSettings` **eagerly** when building
  `TokenValidationParameters` (the in-memory test configuration is applied later, at
  `builder.Build()`); without them the host signs with the test secret (`AuthService` binds
  `IOptions` lazily) but validates with the placeholder → every authenticated request returned 401.
- Previous env values are saved and restored in `DisposeAsync`.
- The CI integration step also carries the same two values as env vars, so the requirement is
  documented and the startup warnings disappear from the runner logs.
- Optional hardening (short-secret check in `StartupSecretsValidator`) was **not** done — kept out
  of scope; the failure now cannot occur in the suite.
- No product code, config, migrations or user-secrets were touched.

### Verification

```
# before the fix, simulating CI (env beats user-secrets)
JwtSettings__Secret='<SET_JWT_SECRET>' dotnet test … → 28/28 failed, IDX10720 (128 bits)

# after the fix, same command
JwtSettings__Secret='<SET_JWT_SECRET>' dotnet test … → 28/28 passed

# normal gates
dotnet test integration                 → 28/28 passed
dotnet test arch                        → 4/4 passed
dotnet build DataForge.slnx --no-incremental → 0 errors, 15 warnings
```

### Coordinator verification (2026-12-12)

- Diff is limited to `ApiFixture.cs` and `.github/workflows/ci.yml`; no product code changed.
- First fix attempt (in-memory config only) reproduced the 401 secondary failure and confirmed the
  eager-read explanation — recorded above.
- Repro and gates re-run independently: fail-before / pass-after with the placeholder env var,
  28/28, 4/4, build 0/15.

### CI confirmation (2026-12-12)

Pushed as `903cdaa`. GitHub Actions run **48985519646** on `main`: all steps green, including
**Integration tests (real PostgreSQL)**. The previous run on `3e7b7d4` (48974371435) is the red
baseline.

