import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const layoutSource = readFileSync(
  new URL("./DashboardLayout.tsx", import.meta.url),
  "utf8"
);

describe("professional workspace navigation", () => {
  it("keeps the five core learning destinations in the sidebar", () => {
    expect(layoutSource).toContain('label: "Overview"');
    expect(layoutSource).toContain('label: "Materials"');
    expect(layoutSource).toContain('label: "AI assistant"');
    expect(layoutSource).toContain('label: "Study planner"');
    expect(layoutSource).toContain('label: "Progress"');
  });

  it("keeps Settings in the user menu without an Upgrade control", () => {
    expect(layoutSource).toContain('handleNavigation("/settings")');
    expect(layoutSource).not.toContain("Upgrade");
  });
});
