vi.mock("./_core/env", () => ({
  ENV: { tavilyApiKey: "test-tavily-key" },
}));

import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseWebSources, searchWeb } from "./webSearch";

describe("web source helpers", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("parses only well-formed persisted web sources", () => {
    expect(
      parseWebSources(
        JSON.stringify([
          {
            title: "Course reference",
            url: "https://example.com/reference",
            snippet: "A useful source.",
          },
          { title: "Incomplete" },
        ])
      )
    ).toEqual([
      {
        title: "Course reference",
        url: "https://example.com/reference",
        snippet: "A useful source.",
      },
    ]);
    expect(parseWebSources("not-json")).toEqual([]);
  });

  it("normalizes online search results into citation-ready sources", async () => {
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          results: [
            {
              title: "Current academic article",
              url: "https://example.com/article",
              content: "  Useful   current context for students.  ",
            },
            { title: "Missing URL", content: "Should not be returned" },
          ],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchWeb("current academic topic")).resolves.toEqual([
      {
        title: "Current academic article",
        url: "https://example.com/article",
        snippet: "Useful current context for students.",
      },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.tavily.com/search",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("returns a safe assistant-facing error when the search provider fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("Unavailable", { status: 503 })));

    await expect(searchWeb("current academic topic")).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "Online search is temporarily unavailable. Please try again in a moment.",
    });
  });
});
