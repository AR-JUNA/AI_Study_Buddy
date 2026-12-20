import { describe, expect, it } from "vitest";

const runLiveCredentialCheck =
  process.env.VALIDATE_TAVILY_SECRET === "true";

describe.runIf(runLiveCredentialCheck)("Tavily credential smoke test", () => {
  it("authenticates a lightweight source search", async () => {
    const apiKey = process.env.TAVILY_API_KEY;
    expect(apiKey).toBeTruthy();

    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: "AI Study Buddy",
        search_depth: "ultra-fast",
        max_results: 1,
      }),
    });

    expect(response.ok).toBe(true);
    const payload = (await response.json()) as { results?: unknown[] };
    expect(Array.isArray(payload.results)).toBe(true);
  }, 15_000);
});
