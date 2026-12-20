import { describe, expect, it } from "vitest";
import { normalizeAssistantResponse } from "./assistantResponse";

describe("assistant response formatting", () => {
  it("removes standalone dash artifacts and keeps meaningful markdown lists", () => {
    expect(
      normalizeAssistantResponse("-\n- ## Key idea\n\n- First point\n- Second point")
    ).toBe("## Key idea\n\n- First point\n- Second point");
  });

  it("normalizes excess blank lines without changing content", () => {
    expect(normalizeAssistantResponse("## Summary\n\n\n\nClear answer")).toBe(
      "## Summary\n\nClear answer"
    );
  });
});
