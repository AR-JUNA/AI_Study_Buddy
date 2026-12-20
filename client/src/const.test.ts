import { describe, expect, it } from "vitest";
import { buildOAuthUrl, getDirectGoogleRequestedOrigin } from "./const";

describe("Manus OAuth entry controls", () => {
  it("builds a sign-in URL for the Manus portal", () => {
    const url = new URL(
      buildOAuthUrl({
        portalUrl: "https://oauth.example.com",
        appId: "study-app",
        redirectUri: "https://study.example.com/api/oauth/callback",
        state: "signed-state",
        intent: "signIn",
      })
    );
    expect(url.pathname).toBe("/app-auth");
    expect(url.searchParams.get("type")).toBe("signIn");
    expect(url.searchParams.get("appId")).toBe("study-app");
    expect(url.searchParams.get("provider")).toBeNull();
  });

  it("builds account-creation and Google sign-in URLs", () => {
    const signUp = new URL(
      buildOAuthUrl({
        portalUrl: "https://oauth.example.com",
        appId: "study-app",
        redirectUri: "https://study.example.com/api/oauth/callback",
        state: "signed-state",
        intent: "signUp",
      })
    );
    const google = new URL(
      buildOAuthUrl({
        portalUrl: "https://oauth.example.com",
        appId: "study-app",
        redirectUri: "https://study.example.com/api/oauth/callback",
        state: "signed-state",
        intent: "signIn",
        provider: "google",
      })
    );
    expect(signUp.searchParams.get("type")).toBe("signUp");
    expect(google.searchParams.get("type")).toBe("signIn");
    expect(google.searchParams.get("provider")).toBe("google");
  });

  it("uses the registered production origin when Google sign-in is launched from a preview host", () => {
    expect(
      getDirectGoogleRequestedOrigin(
        "https://3000-preview.manus.computer",
        "3000-preview.manus.computer"
      )
    ).toBe("https://aistudyapp-w3shtskz.manus.space");
    expect(
      getDirectGoogleRequestedOrigin(
        "https://aistudyapp-w3shtskz.manus.space",
        "aistudyapp-w3shtskz.manus.space"
      )
    ).toBe("https://aistudyapp-w3shtskz.manus.space");
  });
});
