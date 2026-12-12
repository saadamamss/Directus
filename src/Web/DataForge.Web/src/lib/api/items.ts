import apiClient from "./client";
import type { Item, PaginatedResult } from "@/types/api";

// `Item` is mirrored once in `@/types/api`; re-exported for existing import sites.
export type { Item };

/** Item list envelope — the backend's `PaginatedResult<Item>`. */
export type ItemsResponse = PaginatedResult<Item>;

// ── API calls ───────────────────────────────────────────────────────────────

export async function fetchItems(
  collectionName: string,
  params?: {
    page?: number;
    limit?: number;
    search?: string;
    fields?: string;
    /** Directus-style filter as a JSON string, e.g. JSON.stringify({ title: { _eq: "Hello" } }) */
    filter?: string;
  }
): Promise<ItemsResponse> {
  const { data } = await apiClient.get(`/items/${collectionName}`, { params });
  return data;
}

export async function fetchItem(collectionName: string, id: number): Promise<Item> {
  const { data } = await apiClient.get(`/items/${collectionName}/${id}`);
  return data;
}

export async function createItem(collectionName: string, payload: Record<string, unknown>): Promise<Item> {
  const { data } = await apiClient.post(`/items/${collectionName}`, payload);
  return data;
}

export async function updateItem(collectionName: string, id: number, payload: Record<string, unknown>): Promise<Item> {
  const { data } = await apiClient.patch(`/items/${collectionName}/${id}`, payload);
  return data;
}

export async function deleteItems(collectionName: string, ids: number[]): Promise<void> {
  await apiClient.delete(`/items/${collectionName}`, { data: { ids } });
}
