import { describe, expect, it } from "vitest";
import { getAIGenerationErrorMessage } from "./aiGenerationError";

describe("AI generation error guidance", () => {
  it("replaces exhausted-usage provider details with a safe learner-facing message", () => {
    expect(
      getAIGenerationErrorMessage({
        message:
          'LLM invoke failed: 412 Precondition Failed – {"code":9,"message":"your account has hit a usage exhausted"}',
      })
    ).toBe("AI generation is temporarily unavailable. Please try again later.");
  });

  it("replaces Gemini provider details with the same safe learner-facing message", () => {
    expect(
      getAIGenerationErrorMessage({
        message: "Gemini invoke failed: 429 Too Many Requests – rate limit exceeded",
      })
    ).toBe("AI generation is temporarily unavailable. Please try again later.");
  });

  it("preserves actionable non-provider errors and has a safe fallback", () => {
    expect(getAIGenerationErrorMessage({ message: "Material is still processing." })).toBe(
      "Material is still processing."
    );
    expect(getAIGenerationErrorMessage(null)).toBe(
      "We could not generate this study content right now. Please try again."
    );
  });
});
