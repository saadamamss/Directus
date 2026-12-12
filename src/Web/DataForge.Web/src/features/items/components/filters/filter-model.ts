import type { FilterLogic, FilterOperator } from "@/types/api";

// ── Editor model ────────────────────────────────────────────────────────────
// Query building for the filter bar: the wire shape itself lives in
// `@/types/api`; everything here is browser-side state and serialization.

/** How a value is encoded before it leaves the browser. */
export type FilterValueKind = "string" | "number" | "boolean" | "date" | "uuid";

/** Where the condition points: a column, a related collection's field, or a relation count. */
export type FilterConditionKind = "column" | "relation" | "count";

/** Operators that take no value (`_null`, `_nnull`, `_empty`, `_nempty`). */
export const NO_VALUE_OPERATORS: readonly FilterOperator[] = [
  "_null",
  "_nnull",
  "_empty",
  "_nempty",
];

/** Operators whose value is a list. */
export const ARRAY_OPERATORS: readonly FilterOperator[] = ["_in", "_nin", "_between"];

export interface FilterCondition {
  /** Stable client-side key; never serialized. */
  id: string;
  /** Display path, e.g. `title`, `author.name`, `categories._count`. */
  field: string;
  operator: FilterOperator;
  value: string;
  /** Upper bound, only for `_between`. */
  valueTo?: string;
  valueKind: FilterValueKind;
  kind: FilterConditionKind;
  /** Relation alias on the current collection, e.g. `author` / `categories`. */
  relationField?: string;
  /** Related field inside the relation, e.g. `name`. */
  childField?: string;
  /** `_some` (default) or `_none` for relation paths. */
  modifier?: "some" | "none";
}

export interface FilterGroup {
  logic: FilterLogic;
  conditions: FilterCondition[];
}

export const EMPTY_FILTER_GROUP: FilterGroup = { logic: "and", conditions: [] };

let conditionSeq = 0;

export function newFilterCondition(): FilterCondition {
  conditionSeq += 1;
  return {
    id: `fc_${Date.now().toString(36)}_${conditionSeq}`,
    field: "",
    operator: "_eq",
    value: "",
    valueKind: "string",
    kind: "column",
  };
}

export function hasValueOperator(operator: FilterOperator): boolean {
  return !NO_VALUE_OPERATORS.includes(operator);
}

function coerce(kind: FilterValueKind, raw: string): unknown {
  const trimmed = raw.trim();
  switch (kind) {
    case "number": {
      const n = Number(trimmed);
      return Number.isNaN(n) ? trimmed : n;
    }
    case "boolean":
      return trimmed === "true";
    default:
      return raw;
  }
}

function conditionValue(condition: FilterCondition): unknown {
  if (condition.operator === "_between") {
    return [
      coerce(condition.valueKind, condition.value),
      coerce(condition.valueKind, condition.valueTo ?? ""),
    ];
  }

  if (condition.operator === "_in" || condition.operator === "_nin") {
    return condition.value
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part.length > 0)
      .map((part) => coerce(condition.valueKind, part));
  }

  return coerce(condition.valueKind, condition.value);
}

/** A condition can be sent only when it has a target and a usable value. */
export function isConditionComplete(condition: FilterCondition): boolean {
  if (!condition.field || !condition.operator) return false;
  if (!hasValueOperator(condition.operator)) return true;
  if (condition.value.trim() === "") return false;
  if (condition.operator === "_between" && (condition.valueTo ?? "").trim() === "") return false;

  if (condition.valueKind === "number") {
    const parts =
      condition.operator === "_in" || condition.operator === "_nin"
        ? condition.value.split(",").map((p) => p.trim()).filter(Boolean)
        : [condition.value.trim()];
    return parts.length > 0 && parts.every((p) => !Number.isNaN(Number(p)));
  }

  return true;
}

/** One condition → one Directus-style JSON node. */
export function conditionToNode(condition: FilterCondition): Record<string, unknown> {
  const operator = condition.operator;

  if (condition.kind === "count" && condition.relationField) {
    return {
      [condition.relationField]: { _count: { [operator]: conditionValue(condition) } },
    };
  }

  if (condition.kind === "relation" && condition.relationField && condition.childField) {
    const modifier = condition.modifier === "none" ? "_none" : "_some";
    return {
      [condition.relationField]: {
        [modifier]: { [condition.childField]: { [operator]: conditionValue(condition) } },
      },
    };
  }

  return { [condition.field]: { [operator]: conditionValue(condition) } };
}

/** Filter group → nested JSON object the backend accepts (null when empty). */
export function buildFilterObject(group: FilterGroup): Record<string, unknown> | null {
  const nodes = group.conditions.filter(isConditionComplete).map(conditionToNode);
  if (nodes.length === 0) return null;
  if (nodes.length === 1) return nodes[0];
  return { [group.logic === "or" ? "_or" : "_and"]: nodes };
}

/** Filter group → `filter` query value. */
export function serializeFilters(group: FilterGroup): string | undefined {
  const node = buildFilterObject(group);
  return node ? JSON.stringify(node) : undefined;
}

// ── URL round-trip ──────────────────────────────────────────────────────────

/** Compact, id-less representation stored in the `?filters=` URL param. */
export function encodeFiltersParam(group: FilterGroup): string | null {
  if (group.conditions.length === 0) return null;
  return JSON.stringify({
    logic: group.logic,
    conditions: group.conditions.map(({ id: _id, ...rest }) => rest),
  });
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Restore a group from the URL param; returns null when absent or malformed. */
export function decodeFiltersParam(raw: string | null): FilterGroup | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed) || !Array.isArray(parsed.conditions)) return null;

    const conditions: FilterCondition[] = [];
    for (const entry of parsed.conditions) {
      if (!isPlainObject(entry)) continue;
      if (typeof entry.field !== "string" || typeof entry.operator !== "string") continue;
      const kind = entry.kind;
      if (kind !== "column" && kind !== "relation" && kind !== "count") continue;
      const valueKind = entry.valueKind;
      if (
        valueKind !== "string" &&
        valueKind !== "number" &&
        valueKind !== "boolean" &&
        valueKind !== "date" &&
        valueKind !== "uuid"
      ) {
        continue;
      }

      conditions.push({
        id: newFilterCondition().id,
        field: entry.field,
        operator: entry.operator as FilterOperator,
        value: typeof entry.value === "string" ? entry.value : "",
        valueTo: typeof entry.valueTo === "string" ? entry.valueTo : undefined,
        valueKind,
        kind,
        relationField:
          typeof entry.relationField === "string" ? entry.relationField : undefined,
        childField: typeof entry.childField === "string" ? entry.childField : undefined,
        modifier: entry.modifier === "none" ? "none" : entry.modifier === "some" ? "some" : undefined,
      });
    }

    return {
      logic: parsed.logic === "or" ? "or" : "and",
      conditions,
    };
  } catch {
    return null;
  }
}
