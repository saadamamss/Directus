import type { FieldMeta, FieldResponse, FieldSchema } from "@/lib/api/fields";
import type { RelationResponse } from "@/lib/api/relations";

type FieldOverrides = Partial<Omit<FieldResponse, "meta" | "schema">> & {
  meta?: Partial<FieldMeta>;
  schema?: Partial<FieldSchema>;
};

/** Build a `FieldResponse` with sane defaults, for unit-test fixtures. */
export function makeField(
  input: FieldOverrides & { collection: string; field: string; type: string },
): FieldResponse {
  const { meta, schema, ...rest } = input;
  return {
    ...rest,
    meta: {
      id: 1,
      collectionId: 1,
      name: input.field,
      label: "",
      required: false,
      sortOrder: 0,
      hidden: false,
      readonly: false,
      searchable: false,
      width: "full",
      note: null,
      interface: null,
      special: null,
      options: null,
      isSystem: false,
      createdAt: "2026-12-10T00:00:00Z",
      updatedAt: "2026-12-10T00:00:00Z",
      ...meta,
    },
    schema: {
      dbType: input.type.toLowerCase(),
      defaultValue: null,
      maxLength: null,
      isUnique: false,
      isIndexed: false,
      isNullable: true,
      ...schema,
    },
  };
}

/** Build a `RelationResponse` with sane defaults, for unit-test fixtures. */
export function makeRelation(input: {
  collection: string;
  field: string;
  relatedCollection: string;
  manyCollection?: string;
  oneCollection?: string;
  oneField?: string | null;
}): RelationResponse {
  return {
    collection: input.collection,
    field: input.field,
    relatedCollection: input.relatedCollection,
    meta: {
      id: 1,
      manyCollection: input.manyCollection ?? input.collection,
      manyField: input.field,
      oneCollection: input.oneCollection ?? input.relatedCollection,
      oneField: input.oneField ?? null,
      oneDeselectAction: null,
      junctionField: null,
    },
    schema: {
      constraintName: null,
      table: null,
      column: null,
      foreignKeySchema: null,
      foreignKeyTable: null,
      foreignKeyColumn: null,
      onUpdate: null,
      onDelete: null,
      junctionCollection: null,
      junctionField: null,
      relatedJunctionField: null,
    },
  };
}
