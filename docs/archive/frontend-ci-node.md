# Task: frontend CI runs on a Node version the test stack supports

> **Status:** ✅ COMPLETED 2026-12-12 · **Priority:** HIGH · **Area:** frontend/CI · **Created:** 2026-12-12

## Problem / Goal

GitHub Actions run **48974384149** (`frontend-ci`, `e2e3cbb`) fails the unit-test step:

```
Test Files  (13)
     Tests  no tests
     Errors  13 errors
```

Every test file errors at import:

```
TypeError: Cannot read properties of undefined (reading 'bind')
  at node_modules/undici/lib/interceptor/decompress.js:78:30
  at node_modules/undici/index.js:56:15
```

Cause: the workflow pinned **Node 20.20.2**, but `jsdom@31.1.0` depends on `undici@8.14.1`,
which declares `engines: { node: ">=22.19.0" }`. `undici` builds its decompression table with
`zlib.createZstdDecompress.bind(...)`; `zlib.createZstdDecompress` does not exist on Node 20
(added in 22.15/23.8), so the module throws while loading. Local runs are on Node 24.15 and pass.

## Plan

- [x] Bump the CI workflow to Node 24 (matches the developer machine; satisfies jsdom/undici).
      Keep `cache: npm`.
- [x] Comment in the workflow why Node 20 is not usable, so nobody "downgrades" it back.

## Verification

- Reproduced the CI failure locally under the exact runner version:

  ```
  npx -y node@20.20.2 -e "console.log(typeof require('zlib').createZstdDecompress)"
  # undefined

  npx -y node@20.20.2 node_modules/vitest/vitest.mjs run
  # 13 unhandled errors, TypeError: Cannot read properties of undefined (reading 'bind')
  ```

- Node 24 (local): `npm test` → **110/110 (13 files)**, `npx tsc --noEmit` exit 0,
  `npm run build` exit 0 (11 routes).
- GitHub Actions confirmation recorded in this file after the fix is pushed.

## Notes / Findings

- `npm ci` on Node 20 only warns about the engine mismatch and installs anyway, so the failure
  surfaces at module load, not at install.
- Downgrading `jsdom` (or pinning `undici`) would also work but changes the test environment for no
  benefit; the project's dev machine is already on Node 24.
- No application code, tests or dependencies changed — CI configuration only.

### CI confirmation (2026-12-12)

Pushed as `eaf8b6d`. GitHub Actions run **48987100773** on `main`: install, unit tests, typecheck and
build all green. The red baseline was run **48974384149** (`e2e3cbb`, Node 20).

