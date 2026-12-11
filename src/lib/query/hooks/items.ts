import { useQueries, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchItems,
  fetchItem,
  createItem,
  updateItem,
  deleteItems,
  Item,
  ItemsResponse,
} from "@/lib/api/items";

export function useItems(
  collectionName: string,
  params?: { page?: number; limit?: number; search?: string; fields?: string; filter?: string }
) {
  return useQuery<ItemsResponse>({
    queryKey: ["items", collectionName, params],
    queryFn: () => fetchItems(collectionName, params),
    enabled: !!collectionName,
  });
}

/**
 * How many missing ids `useItemsByIds` will fetch individually. Selected relations
 * beyond this bound fall back to a visible `#id` label instead of disappearing.
 */
export const ITEMS_BY_IDS_FETCH_LIMIT = 25;

/**
 * Resolve relation ids to items for label rendering. The first page (limit 100)
 * covers the common case; ids outside it are fetched one by one with `fetchItem`
 * (bounded by `ITEMS_BY_IDS_FETCH_LIMIT`) so a selection made from a later page
 * still shows its label.
 */
export function useItemsByIds(collectionName: string, ids: number[]) {
  const firstPage = useItems(collectionName, { limit: 100 });
  const firstPageItems = firstPage.data?.items ?? [];
  const knownIds = new Set(firstPageItems.map((item) => item.id));

  const uniqueIds = Array.from(new Set(ids));
  const missingIds = firstPage.isLoading
    ? []
    : uniqueIds
        .filter((id) => !knownIds.has(id))
        .slice(0, ITEMS_BY_IDS_FETCH_LIMIT);

  const missingResults = useQueries({
    queries: missingIds.map((id) => ({
      queryKey: ["items", collectionName, id],
      queryFn: () => fetchItem(collectionName, id),
      enabled: !!collectionName && !!id,
      retry: false,
      staleTime: 30_000,
    })),
  });

  const items = new Map<number, Item>();
  for (const item of firstPageItems) items.set(item.id, item);
  for (const result of missingResults) {
    if (result.data) items.set(result.data.id, result.data);
  }

  return {
    items,
    isLoading: firstPage.isLoading || missingResults.some((result) => result.isPending),
  };
}

export function useItem(collectionName: string, id: number) {
  return useQuery<Item>({
    queryKey: ["items", collectionName, id],
    queryFn: () => fetchItem(collectionName, id),
    enabled: !!collectionName && !!id,
  });
}

export function useCreateItem(collectionName: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: Record<string, unknown>) => createItem(collectionName, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items", collectionName] });
    },
  });
}

export function useUpdateItem(collectionName: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Record<string, unknown> }) =>
      updateItem(collectionName, id, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["items", collectionName] });
      queryClient.invalidateQueries({ queryKey: ["items", collectionName, variables.id] });
    },
  });
}

export function useDeleteItems(collectionName: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ids: number[]) => deleteItems(collectionName, ids),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["items", collectionName] });
    },
  });
}
