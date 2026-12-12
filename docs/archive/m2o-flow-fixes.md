# M2O Field Creation Flow — Code Verification

> ✅ **COMPLETED 2026-12-10**
>
> **Status:** DONE · **Priority:** HIGH · **Area:** frontend · **Created:** 2026-05 (relocated 2026-11-11)
>
> **Re-verified 2026-12-10:** items 1 (wire `typeDisabled`) and 2 (duplicate type
> derivation) were already satisfied in the current code — `useAdvancedFieldForm`
> returns `typeDisabled` and `AdvancedFormWrapper` spreads it; `RelationshipTab` no
> longer runs its own PK→type effect. Remaining work implemented: **FK↔fieldKey
> sync** and **locking interface selection for preset-created relation fields**.

## ✅ Correct

1. **Preset `applyPreset('m2o')`** (useAdvancedFieldForm.ts:262-267) does:
   - `setRawType('')`
   - `setSelectedInterface('m2o')`
   - `setActiveTab('Relationship')`
   - `setRelation({ type: 'm2o', relatedCollection: '' })`

2. **Type IS auto-detected** from related collection PK type via TWO duplicated effects:
   - `useAdvancedFieldForm.ts:302-326` — watches `[selectedInterface, relation?.relatedCollection]`
   - `RelationshipTab.tsx:127-145` — watches `[selectedInterface, relatedCollection]`

3. **`handleTypeChange`** (useAdvancedFieldForm.ts:330-332) silently blocks manual type changes:
   ```ts
   if (!isM2O) setRawType(t);
   ```

4. **"This collection"** is already displayed as read-only in `RelationshipTab.tsx:208-210`

5. **FK auto-generation** already works in `RelationshipTab.tsx:87-94`:
   ```ts
   const autoFk = relatedCollection ? `${relatedCollection.replace(/^col_/, "")}_id` : "";
   ```

6. **`buildPayload()`** handles M2O correctly at `useAdvancedFieldForm.ts:419-456`

---

## ❌ Inaccurate / Needs Correction

1. **"Type must be picked manually" — WRONG**
   - Type IS already auto-detected from PK type
   - BUT `typeDisabled` prop is NEVER passed as `true` (it's declared in AdvancedMode.tsx:82 and SchemaTab.tsx:73 but never wired up)
   - Result: dropdown LOOKS interactive but changes are silently discarded

2. **"Add new `m2o-relation` preset" — DON'T**
   - Existing `'m2o'` preset already works. Adding a new preset requires updating:
     - `CreationPreset` type in `index.tsx:13`
     - `creationMenuItems` in `page.tsx:108-115`
     - `applyPreset` switch in `useAdvancedFieldForm.ts:242-281`
   - Just modify the existing `'m2o'` case

3. **Type derivation is DUPLICATED** — potential race condition:
   - `useAdvancedFieldForm.ts:302-326`
   - `RelationshipTab.tsx:127-145`
   - Both map PK → type but call `setRawType` from different places

4. **`typeDisabled` is a DEAD PROP**
   - Passed through `AdvancedMode` → `SchemaTab` but never set to `true`
   - SchemaTab already has the disabled UI + "Determined by relation" text — just needs wiring

---

## What Actually Needs To Be Done

### 1. Wire `typeDisabled`
- Return `typeDisabled: isM2O` from `useAdvancedFieldForm` hook
- OR set it in `AdvancedFormWrapper` when spreading props
- SchemaTab already handles the disabled state + shows "Determined by relation" text

### 2. Remove Duplicate Type Derivation
- Keep ONE place (suggest the hook's useEffect)
- Remove the useEffect in `RelationshipTab.tsx:127-145`
- The hook's effect already watches `relation?.relatedCollection`

### 3. Sync `fieldKey` with FK
- Currently `RelationshipTab` generates FK but doesn't propagate to `fieldKey`
- `buildPayload()` prefers `relation.foreignKey` over `fieldKey` for M2O
- But Schema tab's Key field stays empty visually
- Solution: in the hook's useEffect (line 302), also call `setFieldKey(pkFieldName)` or `setFieldKey(autoFk)`

### 4. Lock Interface Selection for Preset
- InterfaceTab already filters to show only selected interface (line 51)
- BUT the X button (line 70-75) lets user deselect it
- Add a guard: when created via preset, don't allow interface deselection
- Or track `isPresetCreated` and skip the X

### 5. (Optional) Fix `handleTypeChange` UX
- Currently the dropdown appears interactive but changes are silently discarded
- Either disable it (wire `typeDisabled`) or show a tooltip/explanation

---

## ✅ Result (2026-12-10)

Re-verified before changing anything:

- `typeDisabled` **is** returned by `useAdvancedFieldForm` (`selectedInterface === "m2o" || "o2m"`) and spread through `AdvancedFormWrapper` → `AdvancedMode` → `SchemaTab`; the Type dropdown is really disabled. No change needed.
- `RelationshipTab` **no longer** derives PK→type; only the hook's effect does. No duplicate left.
- `handleTypeChange` guard unchanged.

Implemented:

1. **FK ↔ `fieldKey` sync** — the m2o effect in `useAdvancedFieldForm` now auto-fills the key with `${relatedCollection}_id` for new fields. It remembers its own last auto value (`autoKeyRef`) so changing the related collection replaces the auto key, but a user-typed key is never overwritten. Skipped in edit mode. `RelationshipTab` shows the generated key + an "Auto-filled; edit it in Schema → Key" hint.
2. **Interface lock** — hook returns `interfaceLocked` for non-standard presets (`single-file`, `multiple-file`, `m2o`, `o2m`, `m2m`) on new fields. `InterfaceTab` hides the X, ignores deselect clicks and shows "Chosen by the field preset". It also falls back to the selected interface when it is not listed under `interfacesByType[rawType]` (m2o before a related collection is chosen, or string-PK relations), so the tab no longer renders "No interfaces available".
3. Removed the now-dead `rawType` / `setRawType` props from `RelationshipTab` and `AdvancedMode`.

### Verification

- `npx tsc --noEmit` clean; `npm run build` green.
- Live UI e2e (headless Firefox via geckodriver): login → data-model collection → "Create Field in Advanced Mode" → M2O Relationship → select `authors`:
  - Key auto-filled **authors_id** ✅
  - Type dropdown **disabled** (BIGINT) ✅
  - Interface tab shows "Chosen by the field preset"; clicking the card does not deselect ✅
  - Save → toast "Field created"; DB has field `authors_id` (special `m2o`, interface `select-dropdown-m2o`) + relation `(m2o_probe, authors_id) → (authors)` ✅
- Item create with `authors_id: 1` → `GET ?fields=*.*` resolves the author object ("Saad Ashraf") ✅
- Probe collection/item deleted; leftovers cleaned.

### Found (not fixed — recorded)

- `CollectionService.DeleteAsync` removes junction/m2m relation rows but leaves `relation_metas` rows whose `many_collection` / `one_collection` is the deleted table (m2o/o2m fields). Reproduced: deleting the probe collection left `m2o_probe.authors_id → authors`. Recorded in `docs/progress.md → Known Issues`; orphan cleaned manually. Backend, out of scope for this frontend task.
