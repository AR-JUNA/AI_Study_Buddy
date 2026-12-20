import { TRPCError } from "@trpc/server";
import { ENV } from "./_core/env";

export type WebSearchSource = {
  title: string;
  url: string;
  snippet: string;
};

type TavilySearchResponse = {
  results?: Array<{
    title?: string;
    url?: string;
    content?: string;
  }>;
};

const SEARCH_ENDPOINT = "https://api.tavily.com/search";
const SEARCH_TIMEOUT_MS = 9_000;

export function parseWebSources(value?: string | null): WebSearchSource[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (source): source is WebSearchSource =>
          typeof source?.title === "string" &&
          typeof source?.url === "string" &&
          typeof source?.snippet === "string"
      )
      .slice(0, 4);
  } catch {
    return [];
  }
}

export async function searchWeb(query: string): Promise<WebSearchSource[]> {
  if (!ENV.tavilyApiKey) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Online search is not configured yet.",
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);
  try {
    const response = await fetch(SEARCH_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${ENV.tavilyApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        search_depth: "fast",
        max_results: 4,
        include_answer: false,
        include_raw_content: false,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Search provider returned ${response.status}`);
    }

    const payload = (await response.json()) as TavilySearchResponse;
    return (payload.results ?? [])
      .map(result => ({
        title: result.title?.trim() || "Untitled source",
        url: result.url?.trim() || "",
        snippet: result.content?.replace(/\s+/g, " ").trim() || "",
      }))
      .filter(source => source.url && source.snippet)
      .slice(0, 4);
  } catch (error) {
    if (error instanceof TRPCError) throw error;
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message:
        "Online search is temporarily unavailable. Please try again in a moment.",
      cause: error,
    });
  } finally {
    clearTimeout(timeout);
  }
}
