import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { FieldResponse } from "@/lib/api/fields";
import { useItemsTable } from "./useItemsTable";

function field(
  name: string,
  overrides: { sortOrder?: number; hidden?: boolean; isSystem?: boolean } = {}
): FieldResponse {
  const { sortOrder = 2, hidden = false, isSystem = false } = overrides;
  return {
    collection: "posts",
    field: name,
    type: "string",
    meta: {
      id: sortOrder,
      collectionId: 1,
      name,
      label: name,
      required: false,
      sortOrder,
      hidden,
      readonly: false,
      searchable: false,
      width: "full",
      note: null,
      interface: "input",
      special: null,
      options: null,
      isSystem,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    schema: {
      dbType: "text",
      defaultValue: null,
      maxLength: null,
      isUnique: false,
      isIndexed: false,
      isNullable: true,
    },
  };
}

describe("useItemsTable", () => {
  it("sorts non-system fields and defaults visibility from meta.hidden", () => {
    const fields = [
      field("title", { sortOrder: 1 }),
      field("slug", { sortOrder: 2, hidden: true }),
      field("id", { sortOrder: 0, isSystem: true }),
    ];

    const { result } = renderHook(() => useItemsTable(fields));

    expect(result.current.sortedFields.map((f) => f.field)).toEqual([
      "title",
      "slug",
    ]);
    expect(result.current.visibleFields.map((f) => f.field)).toEqual(["title"]);
    expect(result.current.showColumns).toMatchObject({
      title: true,
      slug: false,
    });
  });

  it("returns no columns while fields are loading", () => {
    const { result } = renderHook(() => useItemsTable(undefined));

    expect(result.current.sortedFields).toEqual([]);
    expect(result.current.visibleFields).toEqual([]);
  });

  it("hides one column without touching the others, then restores defaults", () => {
    const fields = [
      field("title", { sortOrder: 1 }),
      field("slug", { sortOrder: 2 }),
    ];

    const { result } = renderHook(() => useItemsTable(fields));

    act(() => result.current.toggleColumn("slug"));
    expect(result.current.visibleFields.map((f) => f.field)).toEqual(["title"]);

    act(() => result.current.toggleColumn("slug"));
    expect(result.current.visibleFields.map((f) => f.field)).toEqual([
      "title",
      "slug",
    ]);
  });

  it("keeps a toggled-on column visible across refetches", () => {
    const fields = [field("title", { sortOrder: 1 }), field("slug", { sortOrder: 2 })];
    const initial = [fields[0], { ...fields[1], meta: { ...fields[1].meta, hidden: true } }];

    const { result, rerender } = renderHook(
      ({ list }: { list: FieldResponse[] }) => useItemsTable(list),
      { initialProps: { list: initial } }
    );

    act(() => result.current.toggleColumn("slug"));
    expect(result.current.visibleFields.map((f) => f.field)).toEqual([
      "title",
      "slug",
    ]);

    // Refetch returns a new array with the server's hidden default.
    rerender({ list: [fields[0], fields[1]] });
    expect(result.current.visibleFields.map((f) => f.field)).toEqual([
      "title",
      "slug",
    ]);
  });
});
