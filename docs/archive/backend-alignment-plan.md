# Backend Alignment Plan

> ✅ **COMPLETED** — archived 2026-11-11. Raw `onDelete` values pass through unmapped, and `correspondingField` support (DTO + O2M side) is implemented in `backend/Fields/FieldsService.cs`. — Frontend ↔ Backend Gaps

## Context

The frontend field configuration form (`useAdvancedFieldForm` + `RelationshipTab` + `buildPayload`) creates a payload that is sent to the .NET backend's `POST /api/v1/collections/{id}/fields`. After exploring both sides, here are the gaps.

---

## ✅ Already Fixed

### 1. `onDelete` Value Mapping Removed

The backend's `DdlService.AddForeignKeyColumnAsync()` (line 256) accepts raw PostgreSQL trigger actions:

```csharp
var onDeleteClause = onDelete.ToUpperInvariant() switch {
    "CASCADE"   => "ON DELETE CASCADE",
    "RESTRICT"  => "ON DELETE RESTRICT",
    "NO ACTION" => "ON DELETE NO ACTION",
    _           => "ON DELETE SET NULL"
};
```

**Before fix (broken):**
- `mapPgOnDelete()` mapped `"SET NULL"` → `"nullify"`, `"NO ACTION"` → `"nullify"`
- `toDtoOnDelete()` mapped `"SET NULL"` → `"nullify"` (reverse)
- `fromDtoOnDelete()` mapped `"nullify"` → `"SET NULL"` (display)
- Final payload sent `"nullify"` → backend defaulted to `ON DELETE SET NULL` (wrong reason)
- `"no-action"` (hyphenated) → `"NO-ACTION"` after ToUpper → no match → silently became SET NULL ❌

**After fix:**
- All three mapping functions removed
- Select PG values (`"SET NULL"`, `"CASCADE"`, `"RESTRICT"`, `"NO ACTION"`) pass through unmodified
- Backend receives correct PG values, matches
  its switch stringly

---

## ❌ Gap 1: `correspondingField` Not in Backend

### Current state

Frontend sends this in the payload (`buildPayload` lines 459–461, 498–500):

```typescript
if (correspondingField.enabled && correspondingField.fieldKey) {
  payload.correspondingField = { enabled: true, fieldKey: "comments" };
}
```

Backend `CreateFieldDto.cs`:

```csharp
public class CreateFieldDto {
    public string Field { get; set; }
    public string Type { get; set; }
    public FieldMetaPayloadDto? Meta { get; set; }
    public FieldSchemaPayloadDto? Schema { get; set; }
    public RelationDto? Relation { get; set; }
    // ❌ NO correspondingField property
}
```

The property is silently dropped by JSON deserialization. The backend never creates the reverse field.

### What needs to happen

**A. Backend — new DTOs**

```csharp
// Add to a shared location (or inside CreateFieldDto.cs)
public class CorrespondingFieldDto {
    public bool Enabled { get; set; }
    public string FieldKey { get; set; } = string.Empty;
}
```

```csharp
// Add to CreateFieldDto
public CorrespondingFieldDto? CorrespondingField { get; set; }
```

**B. Backend — handle in `FieldsService.CreateAsync()`**

After the forward field/relation is created, if `dto.CorrespondingField is { Enabled: true, FieldKey: not null or empty }`:

| Forward Type | Action |
|---|---|
| **M2O** | Create an O2M field on the **related collection** with `relation.type: "o2m"`, `foreignKey` = the forward field's column name, `onDelete/onDeselect` defaults. Calls `_ddl.AddForeignKeyColumnAsync` on the related table (but wait — the FK already exists from the forward creation). Actually for M2O forward → reverse O2M: the O2M is virtual (ALIAS type), it just creates a `FieldMeta` row + `RelationMeta` row linking back. No DDL needed. |
| **M2M** | Create an O2M field on the **related collection** pointing back through the junction. This is a virtual field (ALIAS) — just `FieldMeta` + `RelationMeta`. |

**C. Frontend — no changes needed**

The frontend already sends `correspondingField` in the payload. The `CreateFieldPayload` interface is `Record<string, unknown>` so it's included.

---

## ❌ Gap 2: M2M `onDeleteRelated` Not Synced

### Current state

RelationshipTab M2M form has 3 trigger selects (lines 563–610):

| Select | State | Synced to parent? |
|--------|-------|-------------------|
| On Deselect of junction | `onDeselect` | ✅ Yes (line 136: `onDeselect`) |
| On Delete of `this` | `onDelete` | ✅ Yes (line 137: `onDelete: onDelete`) |
| On Delete of `related` | `onDeleteRelated` | ❌ **No** — exists locally, never sent |

Meanwhile, the backend's M2M path (`FieldsService.cs` lines 249–289) hardcodes both FK constraints as `ON DELETE CASCADE` and ignores any `onDelete` from the DTO.

### Options

**Option A — Wire `onDeleteRelated` through the full stack:**
- Add `onDeleteRelated` to frontend `RelationDto` type
- Sync it in RelationshipTab's M2M effect
- Add it to backend `RelationDto` + `RelationMeta` model + `FieldsService.CreateAsync()` M2M path
- DdlService would need to accept per-FK onDelete values in `CreateJunctionTableAsync`

**Option B — Remove `onDeleteRelated` from the UI (simpler):**
- The junction FK constraints are hardcoded to CASCADE in the backend anyway
- Remove the "On Delete of related" Select from the M2M UI since it has no effect
- Add a note explaining this

**Option C — Add `onDeleteRelated` to `RelationDto` and store in `RelationMeta`, but keep DDL hardcoded to CASCADE:**
- Minimal backend changes, correct for data tracking
- DDL stays CASCADE (safe default for junction tables)

### Recommendation: **Option C** (record the intent, keep DDL safe)

---

## ❓ Gap 3: Backend `onDelete` Switch Should Explicitly Handle `SET NULL`

`DdlService.cs` line 256–262:

```csharp
onDelete.ToUpperInvariant() switch {
    "CASCADE"   => "ON DELETE CASCADE",
    "RESTRICT"  => "ON DELETE RESTRICT",
    "NO ACTION" => "ON DELETE NO ACTION",
    _           => "ON DELETE SET NULL"   // lazy default
};
```

`SET NULL` and `SET DEFAULT` fall through to the default. This is fine functionally but fragile. It means a typo like `"SETT NULL"` would silently become SET NULL.

**Fix:** Add explicit cases:

```csharp
onDelete.ToUpperInvariant() switch {
    "CASCADE"    => "ON DELETE CASCADE",
    "RESTRICT"   => "ON DELETE RESTRICT",
    "NO ACTION"  => "ON DELETE NO ACTION",
    "SET NULL"   => "ON DELETE SET NULL",
    "SET DEFAULT" => "ON DELETE SET DEFAULT",
    _            => throw new ArgumentException($"Invalid ON DELETE value: {onDelete}")
};
```

---

## 📋 Update: `RELATIONS-MINDMAP.md` Stale Sections

### Section 7 (Relation Action / Trigger Mapping)
Still documents `toDtoOnDelete()` and `fromDtoOnDelete()` which no longer exist. Must be rewritten to reflect raw PG pass-through.

### Section 8 (Corresponding Field)
Describes it as a "secondary mutation" — inaccurate since it's a single payload field. Also references non-existent `RelationDto` containing `correspondingField`.

### Section 9 (Extension Points)
Line 519 references `mapPgOnDelete()` which was removed. Must be updated.

### Missing: Backend Architecture Section
The mindmap is frontend-only. Should add a section documenting backend payload DTOs, `FieldsService.CreateAsync()` per-type flows, and critical mappings (special derivation, onDelete handling).

---

## 📋 Update: `FRONTEND` Payload Verification

### `UpdateFieldDto` ignores `relation`
- Frontend `buildPayload()` always includes `relation` even during editing
- Backend `UpdateAsync()` ignores it (no `relation` in `UpdateFieldDto`)
- This means editing a field's relation settings has no effect on the backend
- If editing relation fields is a supported feature, need to add relation handling to `UpdateFieldDto` + `UpdateAsync()`
- If not, the frontend should strip `relation` from edit payloads to avoid confusion

---

## Execution Order

| # | Task | Files | Effort |
|---|------|-------|--------|
| 1 | Add `CorrespondingFieldDto` to backend + handle in `CreateAsync` for M2O | `CreateFieldDto.cs`, `FieldsService.cs` | Medium — ~40 lines |
| 2 | Add `CorrespondingFieldDto` handling for M2M in `CreateAsync` | `FieldsService.cs` | Small — ~20 lines |
| 3 | Add `onDeleteRelated` to backend `RelationDto` + `RelationMeta` | `CreateFieldDto.cs`, `RelationMeta.cs` | Small — ~5 lines |
| 4 | Wire `onDeleteRelated` in M2M sync + frontend `RelationDto` | `RelationshipTab.tsx`, `fields.ts` | Small — ~5 lines |
| 5 | Fix DdlService switch to explicitly handle SET NULL/SET DEFAULT | `DdlService.cs` | Tiny — ~3 lines |
| 6 | Update `RELATIONS-MINDMAP.md` sections 7, 8, 9, add backend | `RELATIONS-MINDMAP.md` | Medium |
| 7 | End-to-end verification (create M2O + corresponding, O2M, M2M + corresponding) | Manual test | Medium |
