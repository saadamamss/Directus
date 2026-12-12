# Task: dependency security sweep — clear every NU1902/NU1903 advisory

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** HIGH · **Area:** backend · **Created:** 2026-12-11

## Problem / Goal

`dotnet list DataForge.slnx package --vulnerable --include-transitive` reports six advisories,
four of them **high**:

| Package | Current | Severity | Advisory | Fixed from |
|---|---|---|---|---|
| Npgsql | 8.0.2 (+8.0.6 in tests) | **high** | GHSA-x9vc-6hfv-hg8c (protocol size overflow → SQL injection) | 8.0.3 |
| System.Text.Json | 8.0.0 (transitive) | **high** | GHSA-hh2w-p6rv-4g7w | 8.0.5 |
| Microsoft.Extensions.Caching.Memory | 8.0.0 (transitive) | **high** | GHSA-qj66-m88j-hmgj | 8.0.1 |
| System.Security.Cryptography.Pkcs | 8.0.1 (transitive) | **high** | GHSA-846f-f764-76mx | 8.0.2 |
| MailKit / MimeKit | 4.9.0 | moderate | GHSA-9j88-vvj5-vhgr / GHSA-g7hc-96xr-gvvx | current 4.x |

`Npgsql` is the driver behind every runtime DDL and item query, so the high-severity advisory is
not cosmetic. `MailKit` is `ForgotPassword`-only (ISS-003).

Goal: bump the direct packages to their patched 8.0.x / 4.x lines, pin any still-vulnerable
transitive package explicitly, and finish with a clean vulnerability report.

## Target versions (checked on nuget.org 2026-12-11 — latest in the same major line)

| Package | Target |
|---|---|
| `Npgsql` (DataForge.Items + IntegrationTests) | **8.0.9** |
| `Npgsql.EntityFrameworkCore.PostgreSQL` (DataModel, Storage, Identity) | **8.0.11** |
| `Microsoft.EntityFrameworkCore.Design` / `.Relational` | **8.0.34** |
| `Microsoft.AspNetCore.Identity.EntityFrameworkCore` | **8.0.34** |
| `Microsoft.AspNetCore.Authentication.JwtBearer` | **8.0.34** |
| `Microsoft.AspNetCore.Mvc.Testing` | **8.0.34** |
| `MailKit` / `MimeKit` | **4.18.2** |

**Do not** jump any package to 9.x/5.x/11.x: the app targets `net8.0` and cross-major bumps are a
separate task. Stay on the same major line.

## Plan

- [x] Apply the version bumps above in the csproj files (Items, DataModel, Storage, Identity,
      Api host, IntegrationTests). Keep versions aligned across projects.
- [x] `dotnet restore` then `dotnet list DataForge.slnx package --vulnerable
      --include-transitive`. If a **high/moderate** transitive is still reported (likely
      `System.Text.Json`, `Microsoft.Extensions.Caching.Memory` or
      `System.Security.Cryptography.Pkcs`), add an explicit top-level `<PackageReference>` at the
      patched version in the project that pulls it (a direct reference wins over the transitive
      version) — do **not** add `NoWarn`/audit suppressions.
- [x] Re-run the report until it is **clean** (no NU1902/NU1903 lines, no `> pkg … High` rows).
      If something genuinely cannot be fixed inside the 8.x line, stop and record it in Notes
      instead of suppressing.
- [x] EF Core patch bumps must not change the model: `dataforge` baselines/migrations stay as
      they are; if a model-changed warning appears, record it — do not add a migration.
- [x] MailKit 4.18.2: confirm `ForgotPassword` still compiles and the `SmtpClient` usage
      (`Host/Port/UseStartTls/AuthenticateAsync/SendAsync`) is unchanged; no live send needed.
- [x] Verify: `dotnet build DataForge.slnx` (0 errors), `dotnet test
      tests/DataForge.IntegrationTests/...` (**17/17** — the boot path runs the migrations and the
      real DDL, so this is the regression gate), `dotnet test tests/DataForge.ArchTests/...` (4/4),
      and a final vulnerability report for the record.
- [x] Also fix **ISS-018** in the same pass (4 module csproj reference `../../SharedKernel` →
      `src/Modules/SharedKernel`, 8× MSB9008): change to `../../../SharedKernel/...`. It touches
      the same files and makes the build report trustworthy. Confirm 0 MSB9008 warnings after.

## Notes / Findings

- Acceptance is behavioural as well as declarative: vulnerable-report clean **and** 17/17
  integration + 4/4 arch, because the Npgsql driver is what every DDL/query path uses.
- `DataForge.Items` references `Npgsql` directly (Dapper); everything else gets it through the EF
  provider, so bumping the provider alone may not move Items — bump both.
- Do not touch `docs/` (`progress.md`, `rules.md`, `issues.md` are coordinator-owned), the
  frontend, or the local `DataForgeDB`. Integration fixture uses `DataForgeDB_Test`.
- Record every version actually applied and any deviation in the Result table.

### Baselines (before the sweep)

`dotnet list DataForge.slnx package --vulnerable --include-transitive` reported:

| Package | Resolved | Severity | Advisory |
|---|---|---|---|
| Npgsql (Items, Storage, ArchTests) + 8.0.6 (IntegrationTests) | 8.0.2 | High | GHSA-x9vc-6hfv-hg8c |
| Microsoft.Extensions.Caching.Memory (Items.Contracts, Items, Storage.*, SharedKernel, both test projects) | 8.0.0 | High | GHSA-qj66-m88j-hmgj |
| System.Text.Json (Items.Contracts, Storage, ArchTests) | 8.0.0 | High | GHSA-hh2w-p6rv-4g7w, GHSA-8g4q-xg66-9fp4 |
| System.Security.Cryptography.Pkcs (both test projects) | 8.0.1 | High | GHSA-846f-f764-76mx, GHSA-2fmv-rv2c-59x7 |
| MailKit + MimeKit (ArchTests, IntegrationTests) | 4.9.0 | Moderate | GHSA-9j88-vvj5-vhgr / GHSA-g7hc-96xr-gvvx |
| System.Net.Http (both test projects) | 4.3.0 | High | GHSA-7jgj-8wvc-jh57 |
| System.Text.RegularExpressions (both test projects) | 4.3.0 | High | GHSA-cmhx-cq75-c4mj |

### Deviations

- **`System.IdentityModel.Tokens.Jwt` 7.1.2 → 7.7.3** (Identity, extra bump not in the brief).
  `Microsoft.AspNetCore.Authentication.JwtBearer` 8.0.34 depends on
  `Microsoft.IdentityModel.Protocols.OpenIdConnect` 7.7.3, which requires this package `>= 7.7.3`;
  the old direct pin caused a `NU1605` package-downgrade **error** on restore. Same 7.x major line.
- **The surviving transitive high was `Microsoft.Bcl.Cryptography 10.0.13`, not the three
  packages the brief anticipated** (`System.Text.Json` 8.0.0 was still there, but the new one was
  Bcl.Cryptography). It arrived through `MailKit 4.18.2 → MimeKit 4.18.2 →
  System.Security.Cryptography.Pkcs 10.0.13 → Microsoft.Bcl.Cryptography 10.0.13`
  (GHSA-jhxf-6qff-p2jg, patched **10.0.16**). Pinned `System.Security.Cryptography.Pkcs` to
  **10.0.16** in `DataForge.Identity`, which lifts Bcl.Cryptography to 10.0.16. This is a 10.0.x
  pin, not 8.0.x: the 8.x line does not contain the dependency, the upstream producer chose 10.0.
  No 9.x/11.x jump was made, and the app still targets `net8.0`.
- **`System.Text.Json` pinned to 8.0.6** in `DataForge.Api` (last 8.0.x on nuget.org). Origin was
  `Serilog.AspNetCore 8.0.0 → Serilog.Settings.Configuration 8.0.0 →
  Microsoft.Extensions.DependencyModel 8.0.0 → System.Text.Json 8.0.0`.
- **Test-project 4.3.0 shims pinned**: origin is `xunit 2.5.3 → NETStandard.Library 1.6.1`.
  Added `System.Net.Http 4.3.4` and `System.Text.RegularExpressions 4.3.1` directly in both
  `DataForge.ArchTests` and `DataForge.IntegrationTests` (4.3.1 is the last version of the latter;
  4.3.4 the last of the former). These are the newest patched packages of that legacy line; no
  net8.0 equivalent exists because the framework itself provides both types.
- `MimeKit` is not referenced directly anywhere — it moves with `MailKit`, so only MailKit was
  bumped (4.9.0 → 4.18.2, which resolves MimeKit 4.18.2).
- `Microsoft.EntityFrameworkCore.Design` / `.Relational`, Identity.EFCore, JwtBearer, Mvc.Testing
  and the Npgsql EF provider were bumped exactly to the brief's targets.
- No `NoWarn`, `NuGetAudit` or `AuditMode` setting was added anywhere.

### Remaining gaps

- `TripleDES`/obsolete-crypto surface inside the vendored `BouncyCastle 2.7.0` (MimeKit's
  dependency) is not flagged by NuGet audit; nothing to do here, noted for the next
  maintenance pass.
- `Serilog.AspNetCore` is still 8.0.0; a bump would remove the need for the explicit
  `System.Text.Json` pin, but the pin is sufficient and is the smaller change.
- `dotnet list … --outdated` still shows newer 8.0.x/minor packages outside the advisory scope
  (Asp.Versioning, Swashbuckle, Serilog). Out of scope for this task.
- The 15 build warnings that remain are pre-existing compiler/EF (CS8604/CS8618/CS8619/CS9336/
  CS0105/EF1002) warnings — zero NuGet warnings, zero `MSB9008`.

### Result

| File | Change |
|---|---|
| `src/Modules/Items/DataForge.Items/DataForge.Items.csproj` | Npgsql **8.0.2 → 8.0.9**; SharedKernel ref `../../` → `../../../` |
| `src/Modules/DataModel/DataForge.DataModel/DataForge.DataModel.csproj` | EF Design **8.0.2 → 8.0.34**, Npgsql EF provider **8.0.2 → 8.0.11**; SharedKernel ref fixed |
| `src/Modules/Storage/DataForge.Storage/DataForge.Storage.csproj` | EF Design **8.0.34**, provider **8.0.11**; SharedKernel ref fixed |
| `src/Modules/Identity/DataForge.Identity/DataForge.Identity.csproj` | MailKit **4.9.0 → 4.18.2**, JwtBearer **8.0.34**, Identity.EFCore **8.0.34**, EF Design **8.0.34**, provider **8.0.11**, Jwt **7.1.2 → 7.7.3**, Pkcs pin **10.0.16**; SharedKernel ref fixed |
| `src/SharedKernel/DataForge.SharedKernel/DataForge.SharedKernel.csproj` | EF Relational **8.0.2 → 8.0.34** |
| `src/Hosts/DataForge.Api/DataForge.Api.csproj` | JwtBearer **8.0.34**, System.Text.Json pin **8.0.6** |
| `tests/DataForge.IntegrationTests/DataForge.IntegrationTests.csproj` | Mvc.Testing **8.0.33 → 8.0.34**, Npgsql **8.0.6 → 8.0.9**, System.Net.Http **4.3.4**, System.Text.RegularExpressions **4.3.1** |
| `tests/DataForge.ArchTests/DataForge.ArchTests.csproj` | System.Net.Http **4.3.4**, System.Text.RegularExpressions **4.3.1** |

Only the 8 csproj files changed — no source, DTO, migration, snapshot or docs edits.

| Gate | Result |
|---|---|
| `dotnet build DataForge.slnx` | **0 errors**, 15 pre-existing compiler warnings, **0 MSB9008**, 0 NuGet warnings |
| `dotnet test tests/DataForge.IntegrationTests/…` | **17 / 17 passed** (boot, migrations, real DDL, items, filters, relations) |
| `dotnet test tests/DataForge.ArchTests/…` | **4 / 4 passed** |
| `dotnet list DataForge.slnx package --vulnerable --include-transitive` | **clean — all 12 projects: "has no vulnerable packages"** |

Final report (verbatim):

```
The following sources were used:
   https://api.nuget.org/v3/index.json

The given project `DataForge.Api` has no vulnerable packages given the current sources.
The given project `DataForge.DataModel.Contracts` has no vulnerable packages given the current sources.
The given project `DataForge.DataModel` has no vulnerable packages given the current sources.
The given project `DataForge.Identity.Contracts` has no vulnerable packages given the current sources.
The given project `DataForge.Identity` has no vulnerable packages given the current sources.
The given project `DataForge.Items.Contracts` has no vulnerable packages given the current sources.
The given project `DataForge.Items` has no vulnerable packages given the current sources.
The given project `DataForge.Storage.Contracts` has no vulnerable packages given the current sources.
The given project `DataForge.Storage` has no vulnerable packages given the current sources.
The given project `DataForge.SharedKernel` has no vulnerable packages given the current sources.
The given project `DataForge.ArchTests` has no vulnerable packages given the current sources.
The given project `DataForge.IntegrationTests` has no vulnerable packages given the current sources.
```

MailKit verification: `Mail/MailService.cs` is untouched; `SmtpClient`, `UseStartTls`,
`AuthenticateAsync` and `SendAsync` all still compile against 4.18.2 (no live send attempted).

### Coordinator verification (2026-12-11)

- `git diff` = 8 csproj files only; no source, no migrations, no `NoWarn`/audit
  suppression anywhere (`grep NoWarn|NuGetAudit|TreatWarningsAsErrors` → none).
- `dotnet list DataForge.slnx package --vulnerable --include-transitive` → **all 12 projects
  report "has no vulnerable packages"** (re-run independently).
- `dotnet build DataForge.slnx --no-incremental` → **0 errors, 0 MSB9008**, 30 pre-existing
  source warnings only (CS8618 ×10, EF1002 ×6, CS0105 ×6, CS9336 ×4, CS8619 ×2, CS8604 ×2 —
  same set as before the bump; normal builds are silent because they are incremental).
- Integration **17/17**, arch **4/4** (run independently after the bump).
- Resolved versions spot-checked with `--include-transitive`: MailKit/MimeKit 4.18.2,
  Pkcs/Bcl.Cryptography 10.0.16, System.Text.Json 8.0.6, System.Net.Http 4.3.4,
  Text.RegularExpressions 4.3.1.
- Nuance for the record: in DataModel/Storage/Identity the EF provider resolves Npgsql **8.0.6**
  transitively (no direct reference), while Items/tests use 8.0.9 — both are above the advisory's
  fixed 8.0.3, so this is version drift, not a vulnerability. Recorded as a note, not a blocker.
