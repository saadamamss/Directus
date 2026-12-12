# Task: backend performance — metadata cache + batch relation resolution

> ✅ **COMPLETED 2026-12-10**

> **Status:** DONE · **Priority:** HIGH · **Area:** backend · **Created:** 2026-12-10

## Problem / Goal

Every items request currently re-reads metadata and resolves relations row-by-row:

- `DataModelReader` hits EF on every call; the Items engine calls it **per row**
  (m2o/o2m relation lookups) and `FilterSqlGenerator` loads **all** collections + relations
  for every filtered list request.
- `ResolveRelations` runs once per row in `FindManyAsync`, issuing per-row queries for m2o,
  o2m and m2m (plus per-junction-row queries at depth ≥ 2). A 100-row `?fields=*.*` list
  becomes hundreds of queries.

Goal: one metadata snapshot (cached, invalidated on schema writes) and a **batch**
relation resolver for lists, with byte-identical response semantics. `FindOneAsync`
stays per-row (single row, no N+1).

## Plan

1. [x] `DataModelCache` (singleton, `IMemoryCache`): full snapshot = collections+fields (ordered) + relations, `AsNoTracking`, guarded cold build.
2. [x] `DataModelReader` serves all reads from the snapshot; add `GetAllAsync` for the filter compiler; invalidate after every metadata write in `CollectionService` / `FieldsService`.
3. [x] `FilterSqlGenerator` compiles from the snapshot instead of two EF queries per request.
4. [x] Capture pre-change response baseline (posts/authors/categories across `fields` variants).
5. [x] `ResolveRelationsBatchAsync` used by `FindManyAsync`: grouped `IN (...)` queries for m2o, o2m depth 0/1, m2m depth 0/1, and depth ≥ 2 (FK objects + recursive subpaths fallback).
6. [x] Verify: diff responses against baseline for all `fields` variants, filters + depth, pagination, arch walls 4/4, build 0 errors.
7. [x] Record results in this file, `docs/progress.md` (status + log), `docs/project.md` if conventions changed.

## Notes / Findings

- `RelationsService` is read-only (relations are written by `FieldsService`), so invalidation lives in `CollectionService` + `FieldsService` `SaveChangesAsync` call sites.
- Existing o2m/m2m queries have no `ORDER BY`; batching preserves unordered semantics (per-root relative order may differ).
- Depth parsing semantics (`ParseDepthConfig`) are intentionally untouched — batching must match every existing branch, including junction column projection, `*`-target validation, `fkCfg.Fields` filtering and `fkCfg.SubPath` recursion.

### Result (2026-12-10)

- Metadata: one cached snapshot per process. Cold build = 2 EF queries; warm = 0. Invalidated after all 9 metadata `SaveChangesAsync` sites in `CollectionService`/`FieldsService` (generation counter prevents stale re-population). `DataModelReader` and `FilterSqlGenerator` both read the snapshot.
- Items lists: `ResolveRelationsBatchAsync` replaces the per-row loop. One grouped `IN (...)` query per relation field instead of N; depth ≥ 2 loads each target collection once and reuses maps; recursive `SubPath` reuses the (cached) metadata and clones shared rows before mutating.
- **Response parity:** 13 baseline variants (`fields=*`, `*.*`, `*.*.*`, specific/deep mixes, authors o2m, categories, filter+fields, page 2) diffed **byte-identical** after canonical array ordering.
- **Benchmark:** scratch `bench_posts` × 40 rows / `bench_posts_bench_tags` × 400 rows. `?fields=*.*&limit=100` ≈ **4–6 ms** (was N+1 ≈ hundreds of queries); `?fields=*.*.*&limit=100` (400 junction rows resolved to objects) ≈ **8–10 ms**. Query count no longer scales with page size (measured flat).
- Cache invalidation verified live: create collection → add field → immediate `GET items` sees it; delete collection cleans up; item CRUD unaffected; filter errors still 400.
- Arch walls 4/4; solution build 0 errors (no new warnings); zero unexpected runtime errors. Scratch collections/junction fully removed (DB back to 3 collections / 20 tables).
