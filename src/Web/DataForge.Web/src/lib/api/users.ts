import apiClient from "./client";
import type { UpdateUserPayload, User } from "@/types/api";

// Re-exported so `import type { X } from "@/lib/api/users"` keeps working.
export type { UpdateUserPayload, User };

export async function updateUser(id: string, payload: UpdateUserPayload): Promise<User> {
  const { data } = await apiClient.patch(`/users/${id}`, payload);
  return data;
}

export async function changePassword(payload: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const { data } = await apiClient.post("/auth/change-password", payload);
  return data;
}
