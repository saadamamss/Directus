import type { FieldResponse } from "@/lib/api/fields";
import type { RelationResponse } from "@/lib/api/relations";
import type { FilterOperator } from "@/types/api";
import type { FilterConditionKind, FilterValueKind } from "./filter-model";
import { NUMBER_TYPES } from "@/shared/constants/fieldTypes";

/**
 * One entry in the field picker. Relation fields contribute their own column
 * (m2o/file UUID) plus one entry per filterable field on the related collection,
 * and a `_count` entry for o2m/m2m.
 */
export interface FilterFieldOption {
  key: string;
  label: string;
  kind: FilterConditionKind;
  valueKind: FilterValueKind;
  relationField?: string;
  childField?: string;
  relationType?: "m2o" | "o2m" | "m2m";
}

const TYPE_KIND: Record<string, FilterValueKind> = {
  STRING: "string",
  TEXT: "string",
  // Numeric types come from the shared set so filters and form coercion agree.
  ...Object.fromEntries([...NUMBER_TYPES].map((type) => [type, "number" as const])),
  BOOLEAN: "boolean",
  DATE: "date",
  DATETIME: "date",
  TIMESTAMP: "date",
  UUID: "uuid",
};

function valueKindFor(field: FieldResponse): FilterValueKind | null {
  return TYPE_KIND[field.type.toUpperCase()] ?? null;
}

/** `field_metas` has no FieldMeta rows; its `url` is virtual, so never expand it. */
const UNEXPANDABLE_COLLECTIONS = new Set(["file_metas"]);

interface RelationTarget {
  relatedCollection: string;
  cardinality: "m2o" | "o2m" | "m2m";
}

function resolveRelationTarget(
  field: FieldResponse,
  tableName: string,
  relations: RelationResponse[]
): RelationTarget | null {
  const special = field.meta.special;

  if (special === "m2o") {
    const relation = relations.find(
      (r) => r.collection === field.collection && r.field === field.field
    );
    return relation
      ? { relatedCollection: relation.relatedCollection, cardinality: "m2o" }
      : null;
  }

  if (special === "o2m") {
    const relation = relations.find(
      (r) => r.meta.oneCollection === tableName && r.meta.oneField === field.field
    );
    return relation
      ? { relatedCollection: relation.meta.manyCollection, cardinality: "o2m" }
      : null;
  }

  if (special === "m2m") {
    // The m2m alias is not its own relation row: find the junction side that
    // points at this collection, then the other side of the same junction.
    const ownJunctionSide = relations.find(
      (r) => r.meta.oneCollection === tableName && r.meta.oneField === field.field
    );
    if (!ownJunctionSide) return null;
    const otherSide = relations.find(
      (r) =>
        r.meta.manyCollection === ownJunctionSide.meta.manyCollection &&
        r.field !== ownJunctionSide.field
    );
    return otherSide
      ? { relatedCollection: otherSide.relatedCollection, cardinality: "m2m" }
      : null;
  }

  return null;
}

interface BuildArgs {
  fields: FieldResponse[];
  /** Every field in the project (store snapshot), used to expand relations. */
  allFields: FieldResponse[];
  relations: RelationResponse[];
  collectionName: string;
  /** Physical table name of the current collection (m2m/o2m relation lookup). */
  tableName: string;
}

/**
 * Build picker options from the current collection's fields.
 *
 * Only fields backed by a real column are offered directly: `ALIAS` fields
 * (o2m/m2m) are virtual and would 400, so they appear only as relation paths
 * or counts. File collections are not expanded because their useful fields
 * (`url`) are computed, not stored.
 */
export function buildFilterFieldOptions({
  fields,
  allFields,
  relations,
  collectionName,
  tableName,
}: BuildArgs): FilterFieldOption[] {
  const options: FilterFieldOption[] = [];
  const sorted = [...fields].sort((a, b) => a.meta.sortOrder - b.meta.sortOrder);

  for (const field of sorted) {
    const label = field.meta.label || field.field;
    const special = field.meta.special;
    const kind = valueKindFor(field);

    // The stored column (m2o FK, file UUID, plain scalar). ALIAS has no column.
    if (field.type.toUpperCase() !== "ALIAS" && kind) {
      options.push({
        key: field.field,
        label,
        kind: "column",
        valueKind: kind,
      });
    }

    const target = resolveRelationTarget(field, tableName, relations);
    if (!target || UNEXPANDABLE_COLLECTIONS.has(target.relatedCollection)) continue;

    const childFields = allFields
      .filter((f) => f.collection === target.relatedCollection)
      .filter((f) => f.type.toUpperCase() !== "ALIAS")
      .filter((f) => !f.meta.isSystem)
      .sort((a, b) => a.meta.sortOrder - b.meta.sortOrder);

    for (const child of childFields) {
      const childKind = valueKindFor(child);
      if (!childKind) continue;
      options.push({
        key: `${field.field}.${child.field}`,
        label: `${label} → ${child.meta.label || child.field}`,
        kind: "relation",
        valueKind: childKind,
        relationField: field.field,
        childField: child.field,
        relationType: target.cardinality,
      });
    }

    // `_count` is only defined for collections of rows (o2m / m2m); the API
    // rejects it on m2o.
    if (target.cardinality !== "m2o") {
      options.push({
        key: `${field.field}._count`,
        label: `${label} (count)`,
        kind: "count",
        valueKind: "number",
        relationField: field.field,
        relationType: target.cardinality,
      });
    }
  }

  return options;
}

export function findFieldOption(
  options: FilterFieldOption[],
  key: string
): FilterFieldOption | undefined {
  return options.find((option) => option.key === key);
}

export const OPERATOR_LABELS: Record<FilterOperator, string> = {
  _eq: "equals",
  _neq: "does not equal",
  _lt: "is less than",
  _lte: "is at most",
  _gt: "is greater than",
  _gte: "is at least",
  _in: "is any of",
  _nin: "is none of",
  _null: "is null",
  _nnull: "is not null",
  _contains: "contains",
  _ncontains: "does not contain",
  _starts_with: "starts with",
  _ends_with: "ends with",
  _between: "is between",
  _empty: "is blank",
  _nempty: "is not blank",
};

/** Operators the picker may offer for a target, by target kind + value type. */
export function operatorsFor(
  kind: FilterConditionKind,
  valueKind: FilterValueKind
): FilterOperator[] {
  if (kind === "count") {
    return ["_eq", "_neq", "_lt", "_lte", "_gt", "_gte", "_between"];
  }

  switch (valueKind) {
    case "string":
      return [
        "_eq",
        "_neq",
        "_contains",
        "_ncontains",
        "_starts_with",
        "_ends_with",
        "_in",
        "_nin",
        "_null",
        "_nnull",
        "_empty",
        "_nempty",
      ];
    case "number":
    case "date":
      return ["_eq", "_neq", "_lt", "_lte", "_gt", "_gte", "_between", "_in", "_nin", "_null", "_nnull"];
    case "boolean":
      return ["_eq", "_neq", "_null", "_nnull"];
    case "uuid":
      return ["_eq", "_neq", "_in", "_nin", "_null", "_nnull"];
  }
}
