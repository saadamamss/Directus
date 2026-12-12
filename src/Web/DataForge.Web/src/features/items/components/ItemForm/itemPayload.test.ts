import { describe, expect, it } from "vitest";
import { buildItemPayload } from "./itemPayload";
import { makeField } from "@/test/fixtures";

const fields = [
  makeField({ collection: "posts", field: "title", type: "STRING" }),
  makeField({ collection: "posts", field: "subtitle", type: "TEXT" }),
  makeField({ collection: "posts", field: "views", type: "INTEGER" }),
  makeField({ collection: "posts", field: "ratio", type: "FLOAT" }),
  makeField({ collection: "posts", field: "price", type: "DECIMAL" }),
  makeField({ collection: "posts", field: "big", type: "BIGINT" }),
  makeField({ collection: "posts", field: "small", type: "SMALLINT" }),
  makeField({ collection: "posts", field: "double", type: "DOUBLE" }),
  makeField({ collection: "posts", field: "numeric", type: "NUMERIC" }),
  makeField({ collection: "posts", field: "published", type: "BOOLEAN" }),
  makeField({ collection: "posts", field: "author", type: "UUID" }),
  makeField({ collection: "posts", field: "gallery", type: "JSON" }),
];

describe("buildItemPayload — numbers", () => {
  it("coerces numeric strings to numbers", () => {
    const payload = buildItemPayload(fields, { views: "12", ratio: "1.5" });

    expect(payload).toEqual({ views: 12, ratio: 1.5 });
  });

  it("turns empty, null and undefined numeric values into null", () => {
    const payload = buildItemPayload(fields, { views: "", price: null, big: undefined });

    expect(payload).toEqual({ views: null, price: null, big: null });
  });

  it("turns unparseable numbers into null", () => {
    const payload = buildItemPayload(fields, { views: "lots", price: {} });

    expect(payload).toEqual({ views: null, price: null });
  });

  it("keeps the decimal point intact", () => {
    expect(buildItemPayload(fields, { price: "19.99" }).price).toBe(19.99);
  });

  it("coerces every numeric column type, not just INTEGER/BIGINT", () => {
    const payload = buildItemPayload(fields, {
      small: "7",
      double: "2.25",
      numeric: "1000.5",
    });

    expect(payload).toEqual({ small: 7, double: 2.25, numeric: 1000.5 });
  });

  it("turns an empty SMALLINT/DOUBLE/NUMERIC input into null", () => {
    expect(
      buildItemPayload(fields, { small: "", double: "", numeric: "" }),
    ).toEqual({ small: null, double: null, numeric: null });
  });
});

describe("buildItemPayload — booleans", () => {
  it("normalizes true / \"true\" / 1 to true", () => {
    for (const value of [true, "true", 1]) {
      expect(buildItemPayload(fields, { published: value })).toEqual({ published: true });
    }
  });

  it("treats false / \"false\" / 0 / undefined as false", () => {
    for (const value of [false, "false", 0, undefined, "1"]) {
      expect(buildItemPayload(fields, { published: value })).toEqual({ published: false });
    }
  });
});

describe("buildItemPayload — passthrough and filtering", () => {
  it("passes strings, uuids and nulls through unchanged", () => {
    expect(
      buildItemPayload(fields, {
        title: "First Post",
        subtitle: null,
        author: "0c0e8a2e-6a53-4f4c-9d3a-63a5c7f0c111",
      }),
    ).toEqual({
      title: "First Post",
      subtitle: null,
      author: "0c0e8a2e-6a53-4f4c-9d3a-63a5c7f0c111",
    });
  });

  it("drops keys that are not fields of the collection", () => {
    expect(
      buildItemPayload(fields, { title: "kept", ghost: "dropped", id: 99 }),
    ).toEqual({ title: "kept" });
  });

  it("returns an empty payload when nothing is set", () => {
    expect(buildItemPayload(fields, {})).toEqual({});
  });
});

describe("buildItemPayload — files", () => {
  it("turns selected file objects into an id array", () => {
    const payload = buildItemPayload(fields, {}, {
      gallery: [{ id: "file-a" }, { id: "file-b" }],
    });

    expect(payload).toEqual({ gallery: ["file-a", "file-b"] });
  });

  it("overrides a stale value with the selected ids", () => {
    const payload = buildItemPayload(fields, { gallery: ["stale"] }, {
      gallery: [{ id: "file-a" }],
    });

    expect(payload).toEqual({ gallery: ["file-a"] });
  });

  it("supports an empty file selection", () => {
    expect(buildItemPayload(fields, {}, { gallery: [] })).toEqual({ gallery: [] });
  });

  it("drops file keys that are not fields of the collection", () => {
    expect(
      buildItemPayload(fields, { title: "Kept" }, {
        gallery: [{ id: "file-a" }],
        removed_field: [{ id: "file-b" }],
      }),
    ).toEqual({ title: "Kept", gallery: ["file-a"] });
  });
});
