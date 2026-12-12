import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FieldResponse } from "@/lib/api/fields";
import type { Item, ItemsResponse } from "@/lib/api/items";
import { fetchItems } from "@/lib/api/items";
import { RelatedItemsDrawer } from "./RelatedItemsDrawer";

vi.mock("@/components/ui/drawer", () => ({
  Drawer: ({ open, children }: { open?: boolean; children?: React.ReactNode }) =>
    open ? React.createElement("div", null, children) : null,
  DrawerContent: ({ children }: { children?: React.ReactNode }) =>
    React.createElement("div", null, children),
  DrawerTitle: ({ children }: { children?: React.ReactNode }) =>
    React.createElement("div", null, children),
}));

vi.mock("@/lib/query/hooks/fields", () => ({
  useFields: () => ({
    data: [
      { field: "title", meta: { label: "Title", isSystem: false, sortOrder: 1, hidden: false } },
    ] as unknown as FieldResponse[],
  }),
}));

vi.mock("@/stores/appStore", () => ({
  useAppStore: () => ({
    collections: [{ meta: { id: 7, name: "authors" } }],
  }),
}));

vi.mock("@/lib/api/items", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/items")>();
  return { ...actual, fetchItems: vi.fn() };
});

function item(id: number, title: string): Item {
  return { id, title };
}

function page(
  items: Item[],
  overrides: Partial<ItemsResponse> = {},
): ItemsResponse {
  return {
    items,
    total: items.length,
    page: 1,
    limit: 50,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
    ...overrides,
  };
}

function renderDrawer(props: Partial<React.ComponentProps<typeof RelatedItemsDrawer>> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onSelect = props.onSelect ?? vi.fn();
  const onClose = props.onClose ?? vi.fn();
  const view = render(
    <QueryClientProvider client={client}>
      <RelatedItemsDrawer
        open
        collectionName="authors"
        onSelect={onSelect}
        onClose={onClose}
        {...props}
      />
    </QueryClientProvider>,
  );
  return { ...view, onSelect, onClose };
}

describe("RelatedItemsDrawer", () => {
  beforeEach(() => {
    vi.mocked(fetchItems).mockReset();
  });

  it("requests the first page at limit 50, then sends the debounced search", async () => {
    vi.mocked(fetchItems).mockResolvedValue(page([item(1, "Ada")]));

    renderDrawer();

    await waitFor(() =>
      expect(fetchItems).toHaveBeenCalledWith("authors", { page: 1, limit: 50 }),
    );
    expect(await screen.findByText("Ada")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Search authors"), {
      target: { value: "lovelace" },
    });

    await waitFor(
      () =>
        expect(fetchItems).toHaveBeenLastCalledWith("authors", {
          page: 1,
          limit: 50,
          search: "lovelace",
        }),
      { timeout: 2000 },
    );
  });

  it("loads page 2 on demand and appends it to the visible rows", async () => {
    vi.mocked(fetchItems).mockImplementation(async (_collection, params) => {
      if (params?.page === 2) {
        return page([item(2, "Grace")], {
          page: 2,
          total: 2,
          totalPages: 2,
          hasNext: false,
          hasPrev: true,
        });
      }
      return page([item(1, "Ada")], {
        page: 1,
        total: 2,
        totalPages: 2,
        hasNext: true,
      });
    });

    renderDrawer();

    expect(await screen.findByText("Ada")).toBeInTheDocument();
    expect(screen.getByText("Showing 1 of 2")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Load more" }));

    expect(await screen.findByText("Grace")).toBeInTheDocument();
    expect(screen.getByText("Ada")).toBeInTheDocument();
    expect(screen.getByText("Showing 2 of 2")).toBeInTheDocument();
    expect(fetchItems).toHaveBeenCalledWith("authors", { page: 2, limit: 50 });
    expect(screen.queryByRole("button", { name: "Load more" })).not.toBeInTheDocument();
  });

  it("selects an item that only appears on page 2", async () => {
    vi.mocked(fetchItems).mockImplementation(async (_collection, params) => {
      if (params?.page === 2) {
        return page([item(2, "Grace")], {
          page: 2,
          total: 2,
          totalPages: 2,
          hasNext: false,
          hasPrev: true,
        });
      }
      return page([item(1, "Ada")], {
        page: 1,
        total: 2,
        totalPages: 2,
        hasNext: true,
      });
    });

    const { onSelect, onClose } = renderDrawer();

    await screen.findByText("Ada");
    await userEvent.click(screen.getByRole("button", { name: "Load more" }));
    await userEvent.click(await screen.findByText("Grace"));
    await userEvent.click(screen.getByTitle("Confirm selection"));

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
    expect(onClose).toHaveBeenCalled();
  });

  it("says when a search matches nothing", async () => {
    vi.mocked(fetchItems).mockImplementation(async (_collection, params) =>
      params?.search
        ? page([])
        : page([item(1, "Ada")], { total: 1 }),
    );

    renderDrawer();
    await screen.findByText("Ada");

    fireEvent.change(screen.getByLabelText("Search authors"), {
      target: { value: "nobody" },
    });

    expect(
      await screen.findByText('No items match "nobody".', undefined, { timeout: 2000 }),
    ).toBeInTheDocument();
  });
});
