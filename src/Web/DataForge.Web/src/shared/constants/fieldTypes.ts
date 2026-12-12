/**
 * Column types the form treats as numbers: form values are coerced with
 * `Number` and empty input becomes `null`.
 *
 * Single source of truth — item payload coercion, numeric form defaults and the
 * filters field options all read this set.
 */
export const NUMBER_TYPES = new Set([
  "INTEGER",
  "BIGINT",
  "SMALLINT",
  "FLOAT",
  "DOUBLE",
  "DECIMAL",
  "NUMERIC",
]);
