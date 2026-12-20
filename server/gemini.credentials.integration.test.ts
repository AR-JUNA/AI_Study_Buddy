import { describe, expect, it } from "vitest";
import { invokeLLM } from "./_core/llm";

describe("Gemini credentials", () => {
  it("can list available Gemini models using the configured server-side key", async () => {
    const apiKey = process.env.GEMINI_API_KEY;
    expect(apiKey).toBeTruthy();

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey ?? "")}`
    );

    expect(response.status).toBe(200);
    const payload = (await response.json()) as { models?: Array<{ name?: string }> };
    expect(payload.models?.some(model => model.name?.includes("gemini"))).toBe(true);
  }, 30_000);

  it("can generate a minimal response with the configured backup model", async () => {
    const apiKey = process.env.GEMINI_API_KEY;
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${encodeURIComponent(apiKey ?? "")}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: "Reply with the single word: ready" }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 256 },
        }),
      }
    );

    expect(response.status).toBe(200);
    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    expect(payload.candidates?.[0]?.content?.parts?.[0]?.text).toMatch(/ready/i);
  }, 30_000);

  it("returns one schema-valid grounded quiz question through the shared Gemini transport", async () => {
    const response = await invokeLLM({
      messages: [
        {
          role: "system",
          content:
            "Create only source-grounded multiple-choice quiz questions. Return JSON matching the supplied schema.",
        },
        {
          role: "user",
          content:
            "Using only this source, create exactly one question: Photosynthesis converts light energy into chemical energy in plants.",
        },
      ],
      maxTokens: 800,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "single_quiz_question",
          schema: {
            type: "object",
            properties: {
              questions: {
                type: "array",
                minItems: 1,
                maxItems: 1,
                items: {
                  type: "object",
                  properties: {
                    prompt: { type: "string" },
                    options: { type: "array", items: { type: "string" } },
                    correctAnswer: { type: "string" },
                  },
                  required: ["prompt", "options", "correctAnswer"],
                },
              },
            },
            required: ["questions"],
          },
        },
      },
    });
    const quiz = JSON.parse(String(response.choices[0]?.message.content)) as {
      questions?: Array<{ prompt?: string; options?: string[]; correctAnswer?: string }>;
    };
    expect(quiz.questions).toHaveLength(1);
    expect(quiz.questions?.[0]?.prompt).toMatch(/photosynthesis|light energy/i);
    expect(quiz.questions?.[0]?.options?.length).toBeGreaterThanOrEqual(2);
    expect(quiz.questions?.[0]?.correctAnswer).toBeTruthy();
  }, 30_000);
});
