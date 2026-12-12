import apiClient from "./client";
import type {
  CreateFieldPayload,
  FieldMeta,
  FieldMetaPayload,
  FieldResponse,
  FieldSchema,
  FieldSchemaPayload,
  ReorderFieldDto,
  RelationDto,
  UpdateFieldPayload,
} from "@/types/api";

// Re-exported so `import type { X } from "@/lib/api/fields"` keeps working.
export type {
  CreateFieldPayload,
  FieldMeta,
  FieldMetaPayload,
  FieldResponse,
  FieldSchema,
  FieldSchemaPayload,
  ReorderFieldDto,
  RelationDto,
  UpdateFieldPayload,
};

export async function fetchFields(collectionId: number): Promise<FieldResponse[]> {
  const { data } = await apiClient.get(`/collections/${collectionId}/fields`);
  return data;
}

export async function fetchAllFields(): Promise<FieldResponse[]> {
  const { data } = await apiClient.get("/fields");
  return data;
}

export async function fetchField(collectionId: number, fieldId: number): Promise<FieldResponse> {
  const { data } = await apiClient.get(`/collections/${collectionId}/fields/${fieldId}`);
  return data;
}

export async function createField(
  collectionId: number,
  payload: CreateFieldPayload
): Promise<FieldResponse> {
  const { data } = await apiClient.post(`/collections/${collectionId}/fields`, payload);
  return data;
}

export async function updateField(
  collectionId: number,
  fieldId: number,
  payload: UpdateFieldPayload
): Promise<FieldResponse> {
  const { data } = await apiClient.patch(`/collections/${collectionId}/fields/${fieldId}`, payload);
  return data;
}

export async function deleteField(collectionId: number, fieldId: number): Promise<void> {
  await apiClient.delete(`/collections/${collectionId}/fields/${fieldId}`);
}

export async function reorderFields(
  collectionId: number,
  items: ReorderFieldDto[]
): Promise<void> {
  await apiClient.patch(`/collections/${collectionId}/fields/sort/reorder`, items);
}
