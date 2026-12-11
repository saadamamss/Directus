import type { FieldResponse } from "@/lib/api/fields";
import { NUMBER_TYPES } from "@/shared/constants/fieldTypes";

/** Minimal shape the payload builder needs from a selected file. */
export interface FileIdLike {
  id: string;
}

/**
 * Coerce form values into the item create/update payload.
 *
 * Pure extraction of the coercion that used to live inline in `handleSave`:
 * numbers become `Number` (empty/NaN → `null`), booleans accept `true` /
 * `"true"` / `1`, everything else passes through. Keys that are not fields of
 * the collection are dropped; multi-file fields become arrays of file ids.
 */
export function buildItemPayload(
  fields: FieldResponse[],
  values: Record<string, unknown>,
  filesFieldData: Record<string, FileIdLike[]> = {},
): Record<string, unknown> {
  const fieldMap = new Map(fields.map((f) => [f.field, f]));
  const payload: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(values)) {
    const field = fieldMap.get(key);
    if (!field) continue;

    if (field.type === "BOOLEAN") {
      payload[key] = value === true || value === "true" || value === 1;
    } else if (NUMBER_TYPES.has(field.type)) {
      const num = value === "" || value == null ? null : Number(value);
      payload[key] = Number.isNaN(num) ? null : num;
    } else {
      payload[key] = value;
    }
  }

  for (const [key, files] of Object.entries(filesFieldData)) {
    // A stale key from a removed/renamed field must not reach the payload.
    if (!fieldMap.has(key)) continue;
    payload[key] = files.map((f) => f.id);
  }

  return payload;
}
