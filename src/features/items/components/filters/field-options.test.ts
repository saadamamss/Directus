import { describe, expect, it } from "vitest";
import {
  buildFilterFieldOptions,
  findFieldOption,
  operatorsFor,
} from "./field-options";
import { makeField, makeRelation } from "@/test/fixtures";

const postsFields = [
  makeField({ collection: "posts", field: "id", type: "INTEGER", meta: { sortOrder: 0, label: "ID" } }),
  makeField({ collection: "posts", field: "title", type: "STRING", meta: { sortOrder: 1, label: "Title" } }),
  makeField({ collection: "posts", field: "published", type: "BOOLEAN", meta: { sortOrder: 2 } }),
  makeField({ collection: "posts", field: "created_at", type: "DATETIME", meta: { sortOrder: 3 } }),
  makeField({
    collection: "posts",
    field: "author",
    type: "INTEGER",
    meta: { sortOrder: 4, label: "Author", special: "m2o" },
  }),
  makeField({
    collection: "posts",
    field: "comments",
    type: "ALIAS",
    meta: { sortOrder: 5, label: "Comments", special: "o2m" },
  }),
  makeField({
    collection: "posts",
    field: "tags",
    type: "ALIAS",
    meta: { sortOrder: 6, label: "Tags", special: "m2m" },
  }),
];

const authorFields = [
  makeField({ collection: "authors", field: "name", type: "STRING", meta: { label: "Name" } }),
  makeField({
    collection: "authors",
    field: "internal",
    type: "STRING",
    meta: { isSystem: true, label: "Internal" },
  }),
];

const commentFields = [
  makeField({ collection: "comments", field: "title", type: "STRING" }),
];

const tagFields = [
  makeField({ collection: "tags", field: "name", type: "STRING" }),
];

const relations = [
  // m2o: posts.author → authors
  makeRelation({
    collection: "posts",
    field: "author",
    relatedCollection: "authors",
    manyCollection: "posts",
    oneCollection: "authors",
  }),
  // o2m: posts.comments ← comments (hidden m2o `oneField` = comments)
  makeRelation({
    collection: "comments",
    field: "post",
    relatedCollection: "posts",
    manyCollection: "comments",
    oneCollection: "posts",
    oneField: "comments",
  }),
  // m2m: posts.tags through junction posts_tags
  makeRelation({
    collection: "posts_tags",
    field: "posts_id",
    relatedCollection: "posts",
    manyCollection: "posts_tags",
    oneCollection: "posts",
    oneField: "tags",
  }),
  makeRelation({
    collection: "posts_tags",
    field: "tags_id",
    relatedCollection: "tags",
    manyCollection: "posts_tags",
    oneCollection: "tags",
  }),
];

const allFields = [...postsFields, ...authorFields, ...commentFields, ...tagFields];

function buildOptions() {
  return buildFilterFieldOptions({
    fields: postsFields,
    allFields,
    relations,
    collectionName: "posts",
    tableName: "posts",
  });
}

describe("buildFilterFieldOptions", () => {
  it("offers stored columns in sort order", () => {
    const keys = buildOptions().map((option) => option.key);

    expect(keys).toEqual([
      "id",
      "title",
      "published",
      "created_at",
      "author",
      "author.name",
      "comments.title",
      "comments._count",
      "tags.name",
      "tags._count",
    ]);
  });

  it("never offers ALIAS fields as their own column", () => {
    const keys = buildOptions().map((option) => option.key);

    expect(keys).not.toContain("comments");
    expect(keys).not.toContain("tags");
  });

  it("maps column types to value kinds", () => {
    const options = buildOptions();

    expect(findFieldOption(options, "id")?.valueKind).toBe("number");
    expect(findFieldOption(options, "published")?.valueKind).toBe("boolean");
    expect(findFieldOption(options, "created_at")?.valueKind).toBe("date");
    expect(findFieldOption(options, "author")?.valueKind).toBe("number");
    expect(findFieldOption(options, "author.name")?.valueKind).toBe("string");
  });

  it("offers relation paths with relation metadata", () => {
    const options = buildOptions();

    expect(findFieldOption(options, "author.name")).toMatchObject({
      kind: "relation",
      relationField: "author",
      childField: "name",
      relationType: "m2o",
      label: "Author → Name",
    });
    expect(findFieldOption(options, "comments.title")?.relationType).toBe("o2m");
    expect(findFieldOption(options, "tags.name")?.relationType).toBe("m2m");
  });

  it("offers _count only for o2m/m2m", () => {
    const options = buildOptions();

    expect(findFieldOption(options, "comments._count")).toMatchObject({
      kind: "count",
      valueKind: "number",
      relationField: "comments",
      label: "Comments (count)",
    });
    expect(findFieldOption(options, "tags._count")?.kind).toBe("count");
    expect(findFieldOption(options, "author._count")).toBeUndefined();
  });

  it("does not expand system fields of a related collection", () => {
    const keys = buildOptions().map((option) => option.key);

    expect(keys).not.toContain("author.internal");
  });

  it("returns only columns when no relations are known", () => {
    const options = buildFilterFieldOptions({
      fields: postsFields,
      allFields,
      relations: [],
      collectionName: "posts",
      tableName: "posts",
    });

    expect(options.map((option) => option.key)).toEqual([
      "id",
      "title",
      "published",
      "created_at",
      "author",
    ]);
  });
});

describe("operatorsFor", () => {
  it("gives string fields text and presence operators", () => {
    expect(operatorsFor("column", "string")).toEqual([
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
    ]);
  });

  it("gives number and date fields comparison and range operators", () => {
    const expected = [
      "_eq",
      "_neq",
      "_lt",
      "_lte",
      "_gt",
      "_gte",
      "_between",
      "_in",
      "_nin",
      "_null",
      "_nnull",
    ];

    expect(operatorsFor("column", "number")).toEqual(expected);
    expect(operatorsFor("column", "date")).toEqual(expected);
  });

  it("gives boolean fields equality and presence operators only", () => {
    expect(operatorsFor("column", "boolean")).toEqual(["_eq", "_neq", "_null", "_nnull"]);
  });

  it("gives uuid fields identity and membership operators", () => {
    expect(operatorsFor("column", "uuid")).toEqual([
      "_eq",
      "_neq",
      "_in",
      "_nin",
      "_null",
      "_nnull",
    ]);
  });

  it("gives count conditions numeric comparison operators only", () => {
    const operators = operatorsFor("count", "number");

    expect(operators).toEqual(["_eq", "_neq", "_lt", "_lte", "_gt", "_gte", "_between"]);
    expect(operators).not.toContain("_in");
    expect(operators).not.toContain("_null");
  });
});
