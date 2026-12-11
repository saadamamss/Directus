import type { FieldResponse } from "@/lib/api/fields";

/** Minimal shape needed from a selected file (same as the payload builder). */
interface FileIdLike {
  id: string;
}

/** Message shown inline for a field the form blocked on submit. */
export const REQUIRED_FIELD_MESSAGE = "This field is required";

/**
 * Required is not enforced server-side for these specials
 * (`ItemsService` skips o2m/m2m/files), so the form must skip them too or it
 * would block saves the API accepts.
 */
const SKIPPED_REQUIRED_SPECIALS = new Set(["o2m", "m2m", "files"]);

function isMissing(value: unknown): boolean {
  if (value == null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

/**
 * Field names of required fields that still have no value.
 *
 * Mirrors the backend rule (required, non-system, special not o2m/m2m/files)
 * and additionally treats an empty string / empty file array as missing so the
 * form blocks before the API can reject the payload.
 */
export function findMissingRequired(
  fields: FieldResponse[],
  values: Record<string, unknown>,
  filesFieldData: Record<string, FileIdLike[]> = {},
): string[] {
  const missing: string[] = [];

  for (const field of fields) {
    if (!field.meta.required || field.meta.isSystem) continue;
    if (field.meta.special && SKIPPED_REQUIRED_SPECIALS.has(field.meta.special)) {
      continue;
    }

    // A files field keeps its selection in `filesFieldData` (possibly `[]`
    // after removing every file), so prefer it over the stale raw value.
    const value = filesFieldData[field.field] ?? values[field.field];
    if (isMissing(value)) missing.push(field.field);
  }

  return missing;
}

/** Order-insensitive, type-tolerant representation used for dirty checks. */
function normalizeValue(value: unknown): string {
  if (value == null) return "";
  if (Array.isArray(value)) {
    return value
      .map((entry) =>
        entry && typeof entry === "object" && "id" in entry
          ? String((entry as { id: unknown }).id)
          : normalizeValue(entry),
      )
      .sort()
      .join("\u0000");
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * Whether the form differs from the values it was loaded with.
 *
 * File selections are compared as id sets (order-insensitive) because the
 * caller stores them as `FileInfo[]` while the baseline holds raw id arrays.
 */
export function isFormDirty(
  initial: Record<string, unknown>,
  values: Record<string, unknown>,
  filesFieldData: Record<string, FileIdLike[]> = {},
): boolean {
  const keys = new Set([
    ...Object.keys(initial),
    ...Object.keys(values),
    ...Object.keys(filesFieldData),
  ]);

  for (const key of keys) {
    const current = key in filesFieldData ? filesFieldData[key] : values[key];
    if (normalizeValue(current) !== normalizeValue(initial[key])) return true;
  }

  return false;
}

export interface MappedFieldError {
  /** Field name when the message names a known field, otherwise undefined. */
  field?: string;
  message: string;
}

/** Backend validation messages look like `Field "<label>" is required`. */
const API_FIELD_ERROR = /^Field "([^"]+)"\s*(.*)$/;

/**
 * Map a backend error message onto a form field.
 *
 * Matches by label first, then by field name (both case-insensitive for the
 * label); anything that does not name a known field stays a form-level message.
 */
export function mapApiFieldError(
  message: string,
  fields: FieldResponse[],
): MappedFieldError {
  const trimmed = (message ?? "").trim();
  const match = API_FIELD_ERROR.exec(trimmed);
  if (!match) return { message: trimmed };

  const [, label, detail] = match;
  const needle = label.toLowerCase();
  const field = fields.find(
    (f) =>
      f.meta.label === label ||
      f.field === label ||
      (f.meta.label ?? "").toLowerCase() === needle ||
      f.field.toLowerCase() === needle,
  );
  if (!field) return { message: trimmed };

  const text = detail.trim();
  if (!text) return { field: field.field, message: trimmed };

  return {
    field: field.field,
    message: /^is required$/i.test(text)
      ? REQUIRED_FIELD_MESSAGE
      : text.charAt(0).toUpperCase() + text.slice(1),
  };
}
