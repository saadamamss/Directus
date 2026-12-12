import apiClient from "./client";
import type { LoginPayload } from "@/types/api";

// Re-exported so `import type { X } from "@/lib/api/auth"` keeps working.
export type { LoginPayload };

export async function loginUser(payload: LoginPayload) {
  const { data } = await apiClient.post("/auth/login", payload);
  return data;
}

export async function getCurrentUser() {
  const { data } = await apiClient.get("/auth/me");
  return data;
}

export async function logoutUser() {
  const { data } = await apiClient.post("/auth/logout");
  return data;
}

export async function refreshSession() {
  const { data } = await apiClient.post("/auth/refresh");
  return data;
}
