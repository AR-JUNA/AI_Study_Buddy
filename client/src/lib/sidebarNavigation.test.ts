import { describe, expect, it } from "vitest";
import { shouldCloseMobileSidebar } from "./sidebarNavigation";

describe("sidebar navigation", () => {
  it("closes the mobile sidebar when moving to another workspace section", () => {
    expect(shouldCloseMobileSidebar("/materials", "/assistant", true)).toBe(
      true
    );
  });

  it("keeps the sidebar state unchanged for the current section", () => {
    expect(shouldCloseMobileSidebar("/materials", "/materials", true)).toBe(
      false
    );
  });

  it("does not collapse the desktop sidebar during navigation", () => {
    expect(shouldCloseMobileSidebar("/materials", "/assistant", false)).toBe(
      false
    );
  });
});
