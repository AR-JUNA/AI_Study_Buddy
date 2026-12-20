import { afterEach, describe, expect, it, vi } from "vitest";
import { invokeLLM, listLLMModels } from "./llm";

describe("Gemini-primary LLM transport", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("maps OpenAI-compatible study requests to Gemini and returns the existing result shape", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          responseId: "gemini-response",
          modelVersion: "gemini-3.6-flash",
          candidates: [
            {
              index: 0,
              content: { parts: [{ text: "Helpful study response" }] },
              finishReason: "STOP",
            },
          ],
          usageMetadata: {
            promptTokenCount: 12,
            candidatesTokenCount: 4,
            totalTokenCount: 16,
          },
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await invokeLLM({
      messages: [
        { role: "system", content: "Teach clearly." },
        { role: "user", content: "Explain the source." },
        { role: "assistant", content: "Earlier answer." },
      ],
      maxTokens: 240,
    });

    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "gemini-3.6-flash:generateContent"
    );
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.systemInstruction.parts[0].text).toBe("Teach clearly.");
    expect(body.contents[0]).toEqual({
      role: "user",
      parts: [{ text: "Explain the source." }],
    });
    expect(body.contents[1].role).toBe("model");
    expect(body.generationConfig.maxOutputTokens).toBe(240);
    expect(result.choices[0]?.message.content).toBe("Helpful study response");
    expect(result.usage?.total_tokens).toBe(16);
  });

  it("passes the requested JSON schema into Gemini structured-output configuration", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: "{\"questions\":[]}" }] } },
          ],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    await invokeLLM({
      messages: [{ role: "user", content: "Return quiz JSON." }],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "quiz_batch",
          schema: {
            type: "object",
            properties: { questions: { type: "array" } },
            required: ["questions"],
          },
        },
      },
    });

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.generationConfig.responseFormat).toEqual({
      text: {
        mimeType: "APPLICATION_JSON",
        schema: {
          type: "object",
          properties: { questions: { type: "array" } },
          required: ["questions"],
        },
      },
    });
  });

  it("lists the available Gemini models through the existing model-list contract", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({ models: [{ name: "models/gemini-3.6-flash" }] }),
          { status: 200 }
        )
      )
    );

    await expect(listLLMModels()).resolves.toEqual({
      object: "list",
      data: [
        {
          id: "gemini-3.6-flash",
          object: "model",
          created: 0,
          owned_by: "google",
        },
      ],
    });
  });

  it("keeps inline image data available to Gemini for conditional PDF visual analysis", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            { content: { parts: [{ text: "The diagram shows a cycle." }] } },
          ],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    await invokeLLM({
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Describe this study diagram." },
            {
              type: "image_url",
              image_url: { url: "data:image/png;base64,aGVsbG8=" },
            },
          ],
        },
      ],
    });

    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body.contents[0].parts).toContainEqual({
      inlineData: { mimeType: "image/png", data: "aGVsbG8=" },
    });
  });
});
