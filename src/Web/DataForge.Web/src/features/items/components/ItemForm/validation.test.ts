import { describe, expect, it } from "vitest";
import { makeField } from "@/test/fixtures";
import {
  findMissingRequired,
  isFormDirty,
  mapApiFieldError,
  REQUIRED_FIELD_MESSAGE,
} from "./validation";

const fields = [
  makeField({
    collection: "posts",
    field: "title",
    type: "STRING",
    meta: { label: "Title", required: true },
  }),
  makeField({
    collection: "posts",
    field: "views",
    type: "INTEGER",
    meta: { label: "Views", required: true },
  }),
  makeField({
    collection: "posts",
    field: "published",
    type: "BOOLEAN",
    meta: { label: "Published", required: true },
  }),
  makeField({
    collection: "posts",
    field: "id",
    type: "INTEGER",
    meta: { label: "ID", required: true, isSystem: true },
  }),
  makeField({
    collection: "posts",
    field: "authors",
    type: "ALIAS",
    meta: { label: "Authors", required: true, special: "o2m" },
  }),
  makeField({
    collection: "posts",
    field: "categories",
    type: "ALIAS",
    meta: { label: "Categories", required: true, special: "m2m" },
  }),
  makeField({
    collection: "posts",
    field: "gallery",
    type: "JSON",
    meta: { label: "Gallery", required: true, special: "files" },
  }),
];

describe("findMissingRequired", () => {
  it("lists required fields with no value, in field order", () => {
    expect(findMissingRequired(fields, {})).toEqual([
      "title",
      "views",
      "published",
    ]);
  });

  it("treats empty strings, null and undefined as missing", () => {
    const missing = findMissingRequired(fields, {
      title: "",
      views: null,
      published: undefined,
    });

    expect(missing).toEqual(["title", "views", "published"]);
  });

  it("treats whitespace-only text as missing", () => {
    expect(
      findMissingRequired(fields, { title: "   ", views: 1, published: false }),
    ).toEqual(["title"]);
  });

  it("accepts 0 and false as values", () => {
    expect(
      findMissingRequired(fields, { title: "Hello", views: 0, published: false }),
    ).toEqual([]);
  });

  it("skips system fields and o2m / m2m / files specials", () => {
    const missing = findMissingRequired(
      [...fields, makeField({
        collection: "posts",
        field: "cover",
        type: "UUID",
        meta: { label: "Cover", required: true, special: "files" },
      })],
      { title: "Hello", views: 1, published: true },
    );

    // Only the skipped specials/system fields remain unset, and none of them
    // may block the save.
    expect(missing).toEqual([]);
  });

  it("does not require non-required fields", () => {
    const optional = makeField({
      collection: "posts",
      field: "subtitle",
      type: "STRING",
      meta: { label: "Subtitle", required: false },
    });

    expect(findMissingRequired([optional], {})).toEqual([]);
  });

  it("treats an empty required file array as missing", () => {
    const gallery = makeField({
      collection: "posts",
      field: "attachments",
      type: "JSON",
      meta: { label: "Attachments", required: true },
    });

    expect(findMissingRequired([gallery], {})).toEqual(["attachments"]);
    expect(
      findMissingRequired([gallery], {}, { attachments: [] }),
    ).toEqual(["attachments"]);
    expect(
      findMissingRequired([gallery], {}, { attachments: [{ id: "file-a" }] }),
    ).toEqual([]);
  });

  it("reads the file selection from filesFieldData over the raw value", () => {
    const gallery = makeField({
      collection: "posts",
      field: "attachments",
      type: "JSON",
      meta: { label: "Attachments", required: true },
    });

    expect(
      findMissingRequired(
        [gallery],
        { attachments: ["stale-id"] },
        { attachments: [] },
      ),
    ).toEqual(["attachments"]);
  });
});

describe("isFormDirty", () => {
  it("is clean when every value matches the initial snapshot", () => {
    const initial = { title: "Hello", views: 3, published: true };
    expect(isFormDirty(initial, { ...initial })).toBe(false);
  });

  it("ignores null / undefined / empty-string differences", () => {
    expect(isFormDirty({ subtitle: null }, { subtitle: "" })).toBe(false);
    expect(isFormDirty({ subtitle: undefined }, {})).toBe(false);
  });

  it("treats a numeric input string as equal to the loaded number", () => {
    expect(isFormDirty({ views: 3 }, { views: "3" })).toBe(false);
  });

  it("is dirty when a value changes", () => {
    expect(isFormDirty({ title: "Hello" }, { title: "Hello!" })).toBe(true);
  });

  it("is dirty when a key appears that was not in the snapshot", () => {
    expect(isFormDirty({}, { title: "Hello" })).toBe(true);
  });

  it("compares file selections as order-insensitive id sets", () => {
    expect(
      isFormDirty(
        { attachments: ["file-a", "file-b"] },
        {},
        { attachments: [{ id: "file-b" }, { id: "file-a" }] },
      ),
    ).toBe(false);
  });

  it("is dirty when a file is added or removed", () => {
    expect(
      isFormDirty(
        { attachments: ["file-a"] },
        {},
        { attachments: [{ id: "file-a" }, { id: "file-b" }] },
      ),
    ).toBe(true);
    expect(
      isFormDirty(
        { attachments: ["file-a", "file-b"] },
        {},
        { attachments: [{ id: "file-a" }] },
      ),
    ).toBe(true);
  });

  it("compares o2m rows by their ids, ignoring order", () => {
    expect(
      isFormDirty(
        { children: [{ id: 1 }, { id: 2 }] },
        { children: [{ id: 2 }, { id: 1 }] },
      ),
    ).toBe(false);
  });
});

describe("mapApiFieldError", () => {
  it("maps a required message to its field by label", () => {
    expect(mapApiFieldError('Field "Title" is required', fields)).toEqual({
      field: "title",
      message: REQUIRED_FIELD_MESSAGE,
    });
  });

  it("matches the field name when the backend uses it instead of the label", () => {
    expect(mapApiFieldError('Field "views" is required', fields).field).toBe(
      "views",
    );
  });

  it("matches labels case-insensitively", () => {
    expect(mapApiFieldError('Field "title" is required', fields).field).toBe(
      "title",
    );
  });

  it("keeps a field-less message when nothing can be matched", () => {
    expect(mapApiFieldError('Field "Unknown" is required', fields)).toEqual({
      message: 'Field "Unknown" is required',
    });
  });

  it("passes through messages that do not name a field", () => {
    expect(mapApiFieldError("Something went wrong", fields)).toEqual({
      message: "Something went wrong",
    });
  });

  it("keeps other field details as the inline message", () => {
    expect(mapApiFieldError('Field "Title" must be unique', fields)).toEqual({
      field: "title",
      message: "Must be unique",
    });
  });

  it("handles an empty message", () => {
    expect(mapApiFieldError("", fields)).toEqual({ message: "" });
  });
});
