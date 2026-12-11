import React from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchItem, fetchItems } from "@/lib/api/items";
import { ITEMS_BY_IDS_FETCH_LIMIT, useItemsByIds } from "./items";

vi.mock("@/lib/api/items", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/items")>();
  return { ...actual, fetchItems: vi.fn(), fetchItem: vi.fn() };
});

function Label({ collection, ids }: { collection: string; ids: number[] }) {
  const { items } = useItemsByIds(collection, ids);
  return (
    <div>
      {ids.map((id) => {
        const item = items.get(id);
        return (
          <span key={id} data-testid={`label-${id}`}>
            {item ? String(item.title) : `#${id}`}
          </span>
        );
      })}
    </div>
  );
}

function renderLabel(ids: number[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <Label collection="authors" ids={ids} />
    </QueryClientProvider>,
  );
}

describe("useItemsByIds", () => {
  beforeEach(() => {
    vi.mocked(fetchItems).mockReset();
    vi.mocked(fetchItem).mockReset();
    vi.mocked(fetchItems).mockResolvedValue({
      items: [{ id: 1, title: "First page" }],
      total: 1,
      page: 1,
      limit: 100,
      totalPages: 1,
      hasNext: false,
      hasPrev: false,
    });
  });

  it("fetches the item for an id outside the first page and renders its label", async () => {
    vi.mocked(fetchItem).mockResolvedValue({ id: 150, title: "Far item" });

    renderLabel([150]);

    expect(screen.getByTestId("label-150")).toHaveTextContent("#150");
    expect(await screen.findByText("Far item")).toBeInTheDocument();
    expect(fetchItem).toHaveBeenCalledWith("authors", 150);
    expect(screen.getByTestId("label-150")).toHaveTextContent("Far item");
  });

  it("caps per-id lookups and keeps a visible #id fallback beyond the cap", async () => {
    vi.mocked(fetchItems).mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      limit: 100,
      totalPages: 0,
      hasNext: false,
      hasPrev: false,
    });
    vi.mocked(fetchItem).mockImplementation(async (_collection, id) => ({
      id,
      title: `Item ${id}`,
    }));

    const ids = Array.from({ length: ITEMS_BY_IDS_FETCH_LIMIT + 5 }, (_, i) => 101 + i);
    renderLabel(ids);

    await waitFor(() =>
      expect(fetchItem).toHaveBeenCalledTimes(ITEMS_BY_IDS_FETCH_LIMIT),
    );

    const cappedId = 101 + ITEMS_BY_IDS_FETCH_LIMIT;
    expect(fetchItem).not.toHaveBeenCalledWith("authors", cappedId);
    expect(screen.getByTestId(`label-${cappedId}`)).toHaveTextContent(`#${cappedId}`);
  });
});
