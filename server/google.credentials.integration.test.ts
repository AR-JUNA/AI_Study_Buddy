import { describe, expect, it } from "vitest";

describe("Google OAuth credentials", () => {
  it("accepts the client credentials at Google’s token endpoint without creating a user session", async () => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    expect(clientId).toBeTruthy();
    expect(clientSecret).toBeTruthy();

    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId ?? "",
        client_secret: clientSecret ?? "",
        code: "deliberately-invalid-validation-code",
        grant_type: "authorization_code",
        redirect_uri:
          "https://aistudyapp-w3shtskz.manus.space/api/auth/google/callback",
      }),
    });

    const body = (await response.json()) as { error?: string };
    expect(response.status).toBe(400);
    expect(body.error).toBe("invalid_grant");
  }, 15_000);
});
