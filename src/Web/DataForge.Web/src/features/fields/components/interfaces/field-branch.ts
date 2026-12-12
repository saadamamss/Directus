import type { FieldResponse } from "@/lib/api/fields";
import type { RelationResponse } from "@/lib/api/relations";
import type { CollectionResponse } from "@/types/api";
import type { FieldNode } from "@/shared/ui/tree-select";

/** Hard cap for the lazy display-template tree (schema is preloaded, no API calls). */
export const MAX_FIELD_BRANCH_DEPTH = 15;

const RELATION_SPECIALS = ["m2o", "o2m", "m2m", "files"];

/**
 * Build one level of the display-template field tree for `collectionName`.
 * Children are loaded lazily by `TreeNode` via the loader from `createFieldBranchLoader`.
 */
export function buildFieldBranch(
  relations: RelationResponse[],
  fields: FieldResponse[],
  collections: CollectionResponse[],
  collectionName: string,
  parentKey: string = "",
  depth: number = 0,
  maxDepth: number = MAX_FIELD_BRANCH_DEPTH
): FieldNode[] {
  if (depth >= maxDepth) return [];

  const collection = collections.find((c) => c.meta.name === collectionName);
  if (!collection) return [];

  const collectionFields = fields.filter(
    (f) => f.meta.collectionId === collection.meta.id
  );

  return collectionFields.map((field) => {
    const special = field.meta.special ?? "";
    const isRelation = RELATION_SPECIALS.includes(special);
    const currentKey = parentKey
      ? `${parentKey}.${field.field}`
      : field.field;

    const node: FieldNode = {
      key: currentKey,
      label: field.meta.label || field.field,
      field: field.field,
      collection: collectionName,
      type: isRelation ? "relation" : "field",
      depth,
      hasChildren: false,
    };

    if (isRelation) {
      node.hasChildren = relations.some(
        (r) =>
          (r.collection === collectionName && r.field === field.field) ||
          (r.meta.oneCollection === collectionName &&
            r.meta.oneField === field.field)
      );
    }

    return node;
  });
}

/**
 * Returns the `loadChildren` callback expected by `TreeNode`, resolving the related
 * collection through the relation metadata (m2o side first, then the o2m alias side).
 */
export function createFieldBranchLoader(
  relations: RelationResponse[],
  fields: FieldResponse[],
  collections: CollectionResponse[]
) {
  return (node: FieldNode): FieldNode[] => {
    if (!node.hasChildren) return [];

    let rel = relations.find(
      (r) => r.collection === node.collection && r.field === node.field
    );
    if (rel) {
      return buildFieldBranch(
        relations,
        fields,
        collections,
        rel.relatedCollection,
        node.key,
        node.depth + 1,
        MAX_FIELD_BRANCH_DEPTH
      );
    }

    rel = relations.find(
      (r) =>
        r.meta.oneCollection === node.collection &&
        r.meta.oneField === node.field
    );
    if (rel) {
      return buildFieldBranch(
        relations,
        fields,
        collections,
        rel.collection,
        node.key,
        node.depth + 1,
        MAX_FIELD_BRANCH_DEPTH
      );
    }

    return [];
  };
}
