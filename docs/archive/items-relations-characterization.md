# Task: relation-resolution characterization tests (ISS-004, slice 1 of 3)

> **Status:** ✅ COMPLETED 2026-12-11 · **Priority:** MEDIUM · **Area:** backend · **Created:** 2026-12-11

## Problem / Goal

ISS-004 wants the 10 raw `NpgsqlConnection` blocks in `ItemsService` (8 relation **reads**, 2
relation **writes**) moved behind `IDynamicTableStore`/`QueryBuilderService`. That code is the
heart of relation resolution — and the current 17-test suite barely asserts it:

- `CollectionLifecycleTests` checks that an m2o **field** resolves to an object and that an o2m
  child row can be created, but **never asserts the resolved o2m/m2m payload**;
- `ItemsAndFiltersTests` covers CRUD/pagination and relational **filters**, not relation depth;
- nothing covers depth 2, m2m replacement, or o2m detach.

Refactoring blind across those paths is how this project would lose relation behaviour. So slice 1
adds characterization tests that pin the current contract **before** any production code moves.

## Plan — new file `backend/tests/DataForge.IntegrationTests/ItemsRelationsTests.cs`

Reuse `Infrastructure` helpers (`CreateCollectionIdAsync`, `CreateFieldAsync`, `CreateItemIdAsync`,
`DataAsync`, `TestDatabase`) and the field/relation payload shapes from
`CollectionLifecycleTests` (`relation = new { type = "o2m"|"m2o"|"m2m", relatedCollection, foreignKey }`).

- [x] **m2o depth 0/1** — parent with `related_ref`; plain GET returns the raw FK; `?fields=*.*`
      returns an object with `id` + the related row's fields.
- [x] **o2m depth 1** — create a parent, attach two children via the o2m payload
      (`children: [id1, id2]`); GET `?fields=*.*` returns **both** children; update the parent with
      a subset → the dropped child's FK column becomes `NULL` (detach path).
- [x] **o2m batching** — two parents with different children; `GET /items/{parent}?fields=*.*`
      must give each parent **only its own** children (this is `BatchO2MAsync`, the batched path).
- [x] **m2m depth 1** — create a parent with `related: [a, b]`; GET `?fields=*.*` returns both
      related rows; assert the junction table has 2 rows.
- [x] **m2m replace/detach** — update with `related: [a]` → junction has 1 row, `b` gone;
      update with `related: []` → junction empty.
- [x] **m2m batching** — two parents with overlapping relations; list GET `?fields=*.*` returns
      per-parent arrays, no cross-contamination.
- [x] **depth 2** — m2o → related → its own m2o (or o2m) resolves one level further
      (`?fields=*.*.*`); assert the nested object, and that depth 1 (`*.*`) returns it flat.
      *Outcome: depth 2 expands m2m junction FKs; a nested m2o stays flat (see Notes).*
- [ ] **file meta enrichment** (only if cheap) — an item with an image field resolves to an object
      whose `url` is populated (`EnrichFileMetaWithUrl`). **Not done** — needs an upload round-trip
      (multipart + real bytes); recorded as a gap instead.

## Notes / Findings

- **8 new tests, 17 existing + 8 = 25, all green.** Characterization only: no production file was
  touched (`git status` shows the new test file alone).
- **No service bug discovered.** Two first-run failures were test-side assertion bugs, not
  behaviour: junction rows at depth 1 carry **both** FK columns (`{parent}_id`, `{related}_id`) plus
  the junction `id`, so scanning *all* numeric / nested values mixed the parent id into the
  related-id set (a related id even collided with the second parent's id). Fixed by asserting the
  concrete `{related}_id` / `{parent}_id` columns — the service payload was correct all along.
- **Documented depth semantics** (test `M2o_nested_inside_a_related_row_stays_flat_even_at_depth_2`):
  a global `*.*.*` does **not** recurse into a related row's own m2o — `related_ref` becomes an
  object at depth 1 and stays an object at depth 2, with its inner `owner_ref` still a raw FK number.
  Only m2m junction FKs are expanded further at depth 2 (both the parent and the related FK become
  objects). Deeper traversal is reachable only through explicit per-path configs
  (`field.fk.subfield`), which is what `ParseDepthConfig` implements — not through bare `*.*.*`.
- **Payload shapes pinned** (used by every test, reusable by slice 2):
  m2o = `{ field, type: "BIGINT", meta: { interface: "select-dropdown-m2o" }, relation: { type: "m2o", relatedCollection } }`;
  o2m = `{ field, type: "ALIAS", meta: { interface: "list-o2m" }, relation: { type: "o2m", relatedCollection, foreignKey } }`;
  m2m = `{ field, type: "ALIAS", meta: { interface: "list-m2m" }, relation: { type: "m2m", relatedCollection } }`.
  m2m junction name/columns are `{parent}_{related}` / `{parent}_id` + `{related}_id` (asserted via
  `TestDatabase.CountAsync` and via the row properties).
- **o2m depth 0** returns a flat array of child ids; **m2m depth 1** returns junction rows (not the
  related rows) — both now asserted, so a refactor cannot silently "fix" them into something else.
- **Ordering is not asserted** anywhere: `BatchO2MAsync`/`BatchM2MAsync` have no `ORDER BY`, so the
  children/related arrays are compared as sets. That is today's contract (no defined order).
- **Deliberately left uncovered (gaps for slice 2):**
  - `EnrichFileMetaWithUrl` / image-field depth (`file_metas.url`) — needs a real upload; the path
    is `ResolveRelatedRow` + `LoadRowsByIdsAsync` on `file_metas`.
  - Explicit per-path fields (`images.*`, `images.file_metas_id.url`, `images.posts_id.images.*`)
    and recursive `*.*.*.*`.
  - Junction cleanup on item delete / collection delete (already covered by
    `CollectionLifecycleTests`), and relation filters (covered by `ItemsAndFiltersTests`).
- Fixture owns `DataForgeDB_Test` only; every test uses unique collection names via
  `ApiTestExtensions.Unique(...)`, so the suite stays order-independent inside the shared fixture.

## Result

| Test | Path pinned |
|---|---|
| `M2o_returns_raw_fk_at_depth_0_and_object_at_depth_1` | `ResolveM2O` / `BatchM2OAsync` depth gate |
| `M2o_nested_inside_a_related_row_stays_flat_even_at_depth_2` | global depth 2 does not recurse m2o |
| `O2m_attaches_children_and_nulls_the_dropped_one` | `SaveO2mRelations` + `ResolveO2MObjects` detach |
| `O2m_batch_resolution_keeps_children_with_their_own_parent` | `BatchO2MAsync` grouping |
| `M2m_depth_1_returns_junction_rows_for_every_related_id` | `ResolveM2MJunction` depth 1 + junction rows |
| `M2m_update_rewrites_the_junction_and_an_empty_list_clears_it` | `SaveM2mRelations` replace/clear |
| `M2m_batch_resolution_does_not_cross_contaminate_parents` | `BatchM2MAsync` grouping |
| `M2m_depth_2_expands_junction_fks_that_depth_1_leaves_flat` | `ResolveM2MJunction` depth ≥ 2 FK expansion |

| Gate | Command | Result |
|---|---|---|
| Build | `dotnet build DataForge.slnx` | 0 errors (pre-existing 15 warnings unchanged) |
| Integration | `dotnet test tests/DataForge.IntegrationTests/DataForge.IntegrationTests.csproj` | **25 passed** (17 existing + 8 new), 0 failed |
| Architecture | `dotnet test tests/DataForge.ArchTests/DataForge.ArchTests.csproj` | **4/4 passed** |

## Deviations

- Depth 2 was implemented as **m2m junction-FK expansion** plus an explicit assertion that a nested
  m2o stays flat, instead of expecting m2o → m2o nesting: the latter is not what the service does
  for a bare `*.*.*`, and a characterization test must describe today's behaviour.
- The optional image/`url` test was skipped (needs a real upload round-trip); noted above.

## Remaining gaps

- `EnrichFileMetaWithUrl` (image field → `url`), explicit per-path depth configs, and `*.*.*.*`
  recursion are untested — candidates for slice 2 or a follow-up test task.

### Coordinator verification (2026-12-11)

- New file only (`git status` → `?? tests/.../ItemsRelationsTests.cs`, 476 lines); no production
  file touched.
- Independently re-run: integration **25/25** (17 + 8), arch **4/4**; build 0 errors.
- The 8 tests map 1:1 to the read paths slice 2 rewrites (both batch methods, both resolve families,
  junction rows, depth gates), so the refactor has a real net.
- Slice-1 finding published: `docs/api-formats.md` now states the depth semantics (`*.*` = one
  level; bare `*.*.*` does **not** recurse into a related row's own m2o; only m2m junction FKs
  expand) and that relation arrays are unordered (no `ORDER BY`).
