import type { StaffRole } from "@/shared/api/types";

export type AdminTabId = "dashboard" | "products" | "promos" | "orders" | "users" | "settings";

export function getAllowedAdminTabs(role: StaffRole | undefined | null): AdminTabId[] {
  if (role === "admin") {
    return ["dashboard", "products", "promos", "orders", "users", "settings"];
  }
  if (role === "moderator") {
    return ["products", "promos"];
  }
  return [];
}

export function getDefaultAdminTab(role: StaffRole | undefined | null): AdminTabId {
  return role === "admin" ? "dashboard" : "products";
}
