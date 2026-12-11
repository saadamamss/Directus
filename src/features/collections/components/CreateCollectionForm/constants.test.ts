import { describe, expect, it } from "vitest";
import { COLLECTION_FORM_TABS, collectionFormSchema } from "./constants";

function parseName(name: string) {
  return collectionFormSchema.safeParse({ name });
}

function nameError(name: string) {
  const result = parseName(name);
  if (result.success) return undefined;
  return result.error.issues.find((issue) => issue.path[0] === "name")?.message;
}

describe("collectionFormSchema — name rules", () => {
  it("rejects an empty name", () => {
    expect(parseName("").success).toBe(false);
    expect(nameError("")).toBe("Collection name is required");
  });

  it("rejects uppercase and hyphens", () => {
    expect(parseName("Bad-Name").success).toBe(false);
    expect(nameError("Bad-Name")).toBe("Only lowercase letters and underscores");
  });

  it("rejects digits", () => {
    expect(parseName("posts_2").success).toBe(false);
    expect(nameError("posts_2")).toBe("Only lowercase letters and underscores");
  });

  it("accepts lowercase snake_case", () => {
    expect(parseName("posts").success).toBe(true);
    expect(parseName("blog_posts").success).toBe(true);
    expect(parseName("_private").success).toBe(true);
  });
});

describe("collectionFormSchema — defaults", () => {
  it("fills pkType, primaryKey and every toggle", () => {
    const data = collectionFormSchema.parse({ name: "posts" });
    expect(data).toEqual({
      name: "posts",
      singleton: false,
      primaryKey: "id",
      pkType: "auto-increment",
      status: false,
      sort: false,
      dateCreated: false,
      userCreated: false,
      dateUpdated: false,
      userUpdated: false,
    });
  });

  it("only allows the three key types", () => {
    for (const pkType of ["auto-increment", "uuid", "string"]) {
      expect(
        collectionFormSchema.safeParse({ name: "posts", pkType }).success,
      ).toBe(true);
    }
    expect(
      collectionFormSchema.safeParse({ name: "posts", pkType: "serial" }).success,
    ).toBe(false);
  });
});

describe("COLLECTION_FORM_TABS", () => {
  it("has exactly two tabs with the expected ids", () => {
    expect(COLLECTION_FORM_TABS).toHaveLength(2);
    expect(COLLECTION_FORM_TABS.map((tab) => tab.id)).toEqual([
      "setup",
      "optional",
    ]);
    expect(COLLECTION_FORM_TABS.map((tab) => tab.label)).toEqual([
      "Collection Setup",
      "Optional Field",
    ]);
  });
});
