# Task: drop the legacy xunit shim pins (ISS-020)

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** LOW · **Area:** backend · **Created:** 2026-12-11

## Problem / Goal

The dependency sweep (`docs/archive/dependency-security-sweep.md`) had to pin two
**netstandard1.3** packages in both test projects to get a clean audit:

```xml
<!-- tests/DataForge.IntegrationTests + tests/DataForge.ArchTests -->
<!-- Explicit pins: xunit 2.5.3 -> NETStandard.Library 1.6.1 pulls the advisory-affected 4.3.0 shims. -->
<PackageReference Include="System.Net.Http" Version="4.3.4" />
<PackageReference Include="System.Text.RegularExpressions" Version="4.3.1" />
```

They only exist because `xunit 2.5.3` targets netstandard1.x and drags `NETStandard.Library 1.6.1`
(and its 4.3.0 shims) into a net8.0 test project. Pinning pre-netstandard2.0 assets is fragile and
hides the real fix.

Goal: move both test projects to `xunit` 2.9.3 (netstandard2.0, no `NETStandard.Library 1.6.1`),
delete the two shim pins, and land with the same clean audit + green suites.

## Plan

- [x] `tests/DataForge.IntegrationTests/DataForge.IntegrationTests.csproj` and
      `tests/DataForge.ArchTests/DataForge.ArchTests.csproj`:
      `xunit` 2.5.3 → **2.9.3**, `xunit.runner.visualstudio` 2.5.3 → **2.8.2**.
      Keep `Microsoft.NET.Test.Sdk` 17.8.0 and `coverlet.collector` 6.0.0 unless restore forces a
      change (record it if so).
- [x] Remove both `System.Net.Http` 4.3.4 and `System.Text.RegularExpressions` 4.3.1 pins and
      their comments from both projects.
- [x] `dotnet restore DataForge.slnx`, then **prove the pins are unnecessary**:
      `dotnet list DataForge.slnx package --include-transitive | grep -E "System.Net.Http|NETStandard.Library"`
      (expect no `NETStandard.Library 1.6.1` and no 4.3.x shims), and
      `dotnet list DataForge.slnx package --vulnerable --include-transitive` → still clean on
      all 12 projects.
- [x] If (and only if) a shim still appears, stop and record which package pulls it — do not
      re-add the pins without explaining why. → **No shim survived; nothing to record.**
- [x] Verify: `dotnet build DataForge.slnx` (0 errors, 0 NuGet warnings, 0 MSB9008),
      `dotnet test tests/DataForge.IntegrationTests/...` (**17/17**),
      `dotnet test tests/DataForge.ArchTests/...` (**4/4**).
- [x] xunit 2.9.x enables newer analyzers: if new xUnit warnings appear (e.g. `xUnit10xx`
      usage/assertion suggestions), record them in Notes — do not suppress or churn tests to
      silence them. → **Zero xUnit10xx warnings; nothing suppressed and no test churn.**

## Notes / Findings

- Applied exactly the planned versions; `Microsoft.NET.Test.Sdk` 17.8.0 and
  `coverlet.collector` 6.0.0 were kept unchanged (restore accepted them, no forced change).
- The transitive grep over `DataForge.slnx --include-transitive` returns **no rows at all** for
  `System.Net.Http` or `NETStandard.Library`: the framework-provided types now come only from the
  net8.0 shared framework, and no project in the graph references `NETStandard.Library` in any
  version. The `4.3.x` pins were therefore pure workaround, as suspected.
- Resolved graph in both test projects (recorded for the audit trail):
  `xunit 2.9.3`, `xunit.assert/core/extensibility.core/extensibility.execution 2.9.3`,
  `xunit.runner.visualstudio 2.8.2`, `xunit.analyzers 1.18.0`, `xunit.abstractions 2.0.3`
  (transitive of `xunit.extensibility.core`; it is not advisory-affected and brings no
  `NETStandard.Library` into the net8.0 graph).
- **Analyzer note:** `xunit.analyzers 1.18.0` is now active (xunit 2.5.3 shipped a much older
  analyzer). It produced **no** new `xUnit10xx`/`xUnit20xx` diagnostics on either suite — the
  build warning set is byte-for-byte the same 15 pre-existing compiler/EF warnings
  (CS8618 ×10, EF1002 ×6, CS0105 ×6, CS9336 ×4, CS8619 ×2, CS8604 ×2 — same packages as before,
  zero NuGet, zero MSB).
- Arch tests still assert the same room walls via `NetArchTest.Rules 1.3.2`; only the xunit
  runner/assert plumbing moved (4/4 green, no assertion edits).
- Only the two test `.csproj` files changed (`git status`: 2 modified). No production csproj,
  source, migration, snapshot, docs or frontend file was touched; the `ArchTests` csproj keeps its
  CRLF line endings.

### Deviations

None — every version in the brief was applied as written.

## Result

| File | Change |
|---|---|
| `tests/DataForge.IntegrationTests/DataForge.IntegrationTests.csproj` | `xunit` **2.5.3 → 2.9.3**, `xunit.runner.visualstudio` **2.5.3 → 2.8.2**; removed `System.Net.Http 4.3.4` + `System.Text.RegularExpressions 4.3.1` and the explanatory comment |
| `tests/DataForge.ArchTests/DataForge.ArchTests.csproj` | same bump and same two pin removals (CRLF preserved) |

| Gate | Result |
|---|---|
| `dotnet restore DataForge.slnx` | success (10/12 up to date, 2 restored) |
| `dotnet list … --include-transitive \| grep -E "System.Net.Http\|NETStandard.Library"` | **no matches** — no `NETStandard.Library 1.6.1`, no 4.3.x shims |
| `dotnet list … --vulnerable --include-transitive` | **clean on all 12 projects** (verbatim below) |
| `dotnet build DataForge.slnx` | **0 errors**, 15 pre-existing compiler warnings, **0 NuGet**, **0 MSB9008**, 0 xUnit warnings |
| `dotnet test tests/DataForge.IntegrationTests/…` | **17 / 17 passed** |
| `dotnet test tests/DataForge.ArchTests/…` | **4 / 4 passed** |

```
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

```xml
<!-- final state of the package block in both test projects -->
<PackageReference Include="xunit" Version="2.9.3" />
<PackageReference Include="xunit.runner.visualstudio" Version="2.8.2" />
```

### Coordinator verification (2026-12-11)

- `git diff` = the two test csproj only: xunit 2.9.3 / runner 2.8.2, both shim pins and their
  comments removed. No production csproj, source or migration touched.
- `dotnet list DataForge.slnx package --include-transitive | grep -E
  "System.Net.Http|NETStandard.Library"` → **no rows** (re-run independently): the 1.6.1 library
  and the 4.3.x shims are gone from the whole graph; the graph now shows xunit 2.9.3 /
  runner 2.8.2 / analyzers 1.18.0 only.
- `--vulnerable --include-transitive` → 12/12 "no vulnerable packages", so the audit stayed clean
  without the workaround.
- `dotnet build --no-incremental` → 0 errors, **15 pre-existing source warnings**, 0 NuGet
  warnings, 0 MSB9008. Integration **17/17**, arch **4/4**.
- No new xUnit analyzer diagnostics, nothing suppressed.
