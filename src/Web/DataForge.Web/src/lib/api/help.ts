import apiClient from "./client";
import type { FieldType } from "@/types/api";

// Re-exported so `import type { X } from "@/lib/api/help"` keeps working.
export type { FieldType };

export async function fetchFieldTypes(): Promise<FieldType[]> {
  const { data } = await apiClient.get("/help/field-types");
  return data as FieldType[];
}
