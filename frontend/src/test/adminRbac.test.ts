import { describe, expect, it } from "vitest";
import { getAllowedAdminTabs, getDefaultAdminTab } from "@/features/admin/adminRbac";

describe("Admin RBAC tabs", () => {
  it("grants full 6 tabs to admin", () => {
    expect(getAllowedAdminTabs("admin")).toEqual([
      "dashboard",
      "products",
      "promos",
      "orders",
      "users",
      "settings",
    ]);
    expect(getDefaultAdminTab("admin")).toBe("dashboard");
  });

  it("restricts moderator to products and promos only", () => {
    expect(getAllowedAdminTabs("moderator")).toEqual(["products", "promos"]);
    expect(getDefaultAdminTab("moderator")).toBe("products");
  });

  it("grants no tabs to customer", () => {
    expect(getAllowedAdminTabs("customer")).toEqual([]);
  });
});
