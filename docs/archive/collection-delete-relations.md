# Task: collection delete must clean up relation metadata

> ✅ **COMPLETED 2026-12-10**
>
> **Status:** DONE · **Priority:** HIGH · **Area:** backend · **Created:** 2026-12-10

## Problem / Goal

`CollectionService.DeleteAsync` only removes relation rows tied to m2m junction tables.
Deleting a collection that owns **m2o** or **o2m** fields leaves orphan rows in
`relation_metas` pointing at the dropped table (reproduced with `m2o_probe.authors_id →
authors`). Orphans can resurface if a collection with the same name is recreated, and
they break the metadata snapshot's integrity.

Goal: deleting a collection removes every relation row that references it (in either
direction) and cleans up the child-side artefacts of its `o2m` fields.

## Plan

- [x] Map every relation shape written by `FieldsService` (m2o, o2m, m2m, files) and what a full delete must undo.
- [x] In `DeleteAsync`: collect relation rows where `many_collection` or `one_collection` is the table; for o2m fields drop the child FK column + hidden child m2o field; remove all collected rows (deduped).
- [x] Verify live: create a scratch collection with m2o and o2m fields, delete it, assert zero `relation_metas` rows reference it and no stray child columns/fields remain.
- [x] Re-run collections/fields/items smoke + arch tests; update task, `docs/progress.md` (Known Issues → fixed, log), archive.

## Notes / Findings

- Bug recorded during M2O flow verification: `docs/progress.md → Known Issues`.
- `FieldsService.DeleteAsync` already has the correct o2m teardown logic (drop FK column on `many_collection`, remove hidden child m2o field) — reuse that shape rather than reinventing it.

### Result (2026-12-10)

`CollectionService.DeleteAsync` now:

1. Loads all relation rows touching the collection **in both directions**.
2. Classifies the one-side rows:
   - own `o2m` → drops the real FK column on the child and removes the hidden child `m2o` field (then drops the relation);
   - own `m2m` / `files` → drops the owned junction table and all its relation rows;
   - anything else (`OneField == null`, or an `o2m` whose child `m2o` is **not** hidden) → incoming.
3. If anything is incoming, throws `InvalidOperationException` → **409 CONFLICT** with the exact `"collection.field"` list **before any DDL**, so a failed delete can no longer leave a half-dropped schema. It also prevents the old silent path where an incoming `m2o + correspondingField` could have its FK column dropped by the o2m cleanup.
4. Otherwise removes every row of the collection (m2o/file + own o2m/m2m/files), drops junction tables, drops the table, deletes the collection (field_metas cascade), and invalidates the metadata cache.

### Verification matrix (live, scratch collections)

| Scenario | Result |
|---|---|
| Collection owning `o2m` + `m2o` + `m2m` + `image` fields, then delete | 200; 0 orphan `relation_metas`; parent table + junction gone; child FK column and hidden child `m2o` field gone; child collection/plain field intact |
| Other collection has `m2o` → target; delete target | 409 with `"ref_holder.target_ref"`; target table + relation untouched |
| Other collection has `m2o + correspondingField` → target; delete target | 409 (no silent FK column drop on the owner) |
| Other collection has `m2m` → target; delete target | 409 with the junction FK (`"m2m_owner_m2m_target.m2m_target_id"`) |
| Cleanup (delete owner first, then target) | 200 / 200 |

- `dotnet build DataForge.slnx` 0 errors · arch walls 4/4 · posts list/relation depth/filter smoke unchanged.
- Test tables/relations fully removed; DB back to `authors`, `categories`, `posts`.

### Deliberate limitation (recorded)

Deleting a collection that is still referenced by another collection's relation returns **409** and asks the user to remove those relation fields first. No cascade-delete option exists yet (a cascade would silently drop another collection's field/column). Tracked in `docs/progress.md → Known Issues`.
