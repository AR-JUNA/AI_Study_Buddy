import { describe, expect, it } from "vitest";
import {
  buildGoogleAuthorizationUrl,
  decodeGoogleOAuthState,
  encodeGoogleOAuthState,
  normalizeGoogleOrigin,
} from "./googleAuth";

describe("direct Google OAuth", () => {
  it("preserves a valid origin and nonce in a state value", () => {
    const state = encodeGoogleOAuthState({
      origin: "https://aistudyapp-w3shtskz.manus.space",
      nonce: "one-time-nonce",
    });
    expect(decodeGoogleOAuthState(state)).toEqual({
      origin: "https://aistudyapp-w3shtskz.manus.space",
      nonce: "one-time-nonce",
    });
  });

  it("rejects malformed OAuth state and insecure non-local origins", () => {
    expect(decodeGoogleOAuthState("not-state")).toBeNull();
    expect(() => normalizeGoogleOrigin("http://example.com")).toThrow(
      "not authorized"
    );
    expect(() => normalizeGoogleOrigin("https://untrusted.example.com")).toThrow(
      "not authorized"
    );
    expect(normalizeGoogleOrigin("http://localhost:3000")).toBe(
      "http://localhost:3000"
    );
  });

  it("builds a direct Google authorization request with minimal sign-in scopes", () => {
    const url = new URL(
      buildGoogleAuthorizationUrl({
        clientId: "client-id",
        redirectUri:
          "https://aistudyapp-w3shtskz.manus.space/api/auth/google/callback",
        state: "csrf-state",
      })
    );
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("scope")).toBe("openid email profile");
    expect(url.searchParams.get("state")).toBe("csrf-state");
    expect(url.searchParams.get("prompt")).toBe("select_account");
  });
});
