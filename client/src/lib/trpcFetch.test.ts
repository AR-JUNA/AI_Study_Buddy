import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchTrpcJson } from "./trpcFetch";

describe("fetchTrpcJson", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses the first response when the API returns JSON", async () => {
    const jsonResponse = new Response(JSON.stringify({ ok: true }), {
      headers: { "content-type": "application/json" },
    });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(jsonResponse);

    const response = await fetchTrpcJson("/api/trpc/dashboard.overview");

    expect(response).toBe(jsonResponse);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      cache: "no-store",
      credentials: "include",
    });
  });

  it("retries a stale HTML fallback with a forced cache reload", async () => {
    const htmlResponse = new Response("<!doctype html><html></html>", {
      headers: { "content-type": "text/html; charset=UTF-8" },
    });
    const jsonResponse = new Response(JSON.stringify({ ok: true }), {
      headers: { "content-type": "application/json" },
    });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(htmlResponse)
      .mockResolvedValueOnce(jsonResponse);

    const response = await fetchTrpcJson("/api/trpc/dashboard.overview");

    expect(response).toBe(jsonResponse);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({ cache: "reload" });
  });
});
