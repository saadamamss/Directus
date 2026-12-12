import apiClient from "./client";
import type { RelationMeta, RelationResponse, RelationSchema } from "@/types/api";

// Re-exported so `import type { X } from "@/lib/api/relations"` keeps working.
export type { RelationMeta, RelationResponse, RelationSchema };

export async function fetchRelations(): Promise<RelationResponse[]> {
  const { data } = await apiClient.get("/relations");
  return data as RelationResponse[];
}
