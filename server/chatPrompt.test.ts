import { describe, expect, it } from "vitest";
import { buildChildFriendlyAssistantPrompt, compactChatHistory } from "./study";

describe("assistant chat prompt compaction", () => {
  it("keeps only the recent conversation turns", () => {
    const messages = Array.from({ length: 10 }, (_, index) => ({
      role: index % 2 ? ("assistant" as const) : ("user" as const),
      content: `message-${index}`,
    }));

    expect(compactChatHistory(messages)).toHaveLength(8);
    expect(compactChatHistory(messages)[0]?.content).toBe("message-2");
  });

  it("caps oversized history messages while keeping their most recent content", () => {
    const content = `${"a".repeat(1_600)}final-detail`;
    const compacted = compactChatHistory([{ role: "user", content }]);

    expect(compacted[0]?.content).toMatch(/^…/);
    expect(compacted[0]?.content).toMatch(/final-detail$/);
    expect(compacted[0]?.content.length).toBeLessThanOrEqual(1_501);
  });

  it("guides the assistant to teach in simple child-friendly language without losing source safeguards", () => {
    const prompt = buildChildFriendlyAssistantPrompt(
      "MATERIAL BODY",
      "ONLINE BODY"
    );

    expect(prompt).toContain("learner aged 5 to 10");
    expect(prompt).toContain("short, friendly sentences");
    expect(prompt).toContain("familiar examples");
    expect(prompt).toContain("primary context");
    expect(prompt).toContain("never invent facts, citations, or URLs");
    expect(prompt).toContain("MATERIAL BODY");
    expect(prompt).toContain("ONLINE BODY");
  });

  it("requires online-search answers to explain results inline and reserve URLs for references", () => {
    const prompt = buildChildFriendlyAssistantPrompt(
      "MATERIAL",
      "[1] Matter overview\\nURL: https://example.com/matter\\nExcerpt: Matter is anything that has mass and takes up space."
    );

    expect(prompt).toContain("explain the answer directly in the chat");
    expect(prompt).toContain("do not reply with only links");
    expect(prompt).toContain("references displayed below the message");
  });

  it("uses the learner’s saved French language and safe-learning preferences", () => {
    const prompt = buildChildFriendlyAssistantPrompt("MATERIAL", "SOURCES", {
      languagePreference: "fr",
      safeLearningMode: true,
    });

    expect(prompt).toContain("Respond in French");
    expect(prompt).toContain("age-appropriate");
    expect(prompt).toContain("a safer study-focused alternative");
  });

  it("uses Spanish when selected while retaining a supportive learning focus", () => {
    const prompt = buildChildFriendlyAssistantPrompt("MATERIAL", "SOURCES", {
      languagePreference: "es",
      safeLearningMode: false,
    });

    expect(prompt).toContain("Respond in Spanish");
    expect(prompt).toContain("supportive, factual, and focused on academic help");
  });
});
