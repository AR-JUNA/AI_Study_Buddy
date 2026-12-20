import { describe, expect, it } from "vitest";

describe("SendGrid credentials", () => {
  it("authorizes the Mail Send endpoint without delivering a message", async () => {
    const apiKey = process.env.SENDGRID_API_KEY;
    expect(apiKey).toBeTruthy();

    const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: "{}",
    });

    // A valid key with only Mail Send access reaches request validation (400)
    // instead of an authentication/authorization response, and no email is sent.
    expect(response.status).toBe(400);
  }, 15_000);
});
