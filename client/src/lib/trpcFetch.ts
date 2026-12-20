const JSON_CONTENT_TYPE = /(?:\/|\+)json\b/i;

function buildApiRequestInit(init?: RequestInit): RequestInit {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  headers.set("Cache-Control", "no-store");
  headers.set("Pragma", "no-cache");

  return {
    ...(init ?? {}),
    cache: "no-store",
    credentials: "include",
    headers,
  };
}

function isJsonResponse(response: Response) {
  return JSON_CONTENT_TYPE.test(response.headers.get("content-type") ?? "");
}

/**
 * tRPC must receive JSON. A stale SPA fallback can occasionally return the
 * index document instead, which otherwise surfaces as "Unexpected token <".
 * Reissue that request with cache-bypass headers before tRPC attempts parsing.
 */
export async function fetchTrpcJson(input: RequestInfo | URL, init?: RequestInit) {
  const requestInit = buildApiRequestInit(init);
  const firstResponse = await globalThis.fetch(input, requestInit);

  if (isJsonResponse(firstResponse)) {
    return firstResponse;
  }

  return globalThis.fetch(input, {
    ...requestInit,
    cache: "reload",
  });
}
