import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const accessPanelSource = readFileSync(
  new URL("./AuthAccessPanel.tsx", import.meta.url),
  "utf8"
);

describe("interactive public entry", () => {
  it("keeps Google, email sign-in, and account creation on the initial public experience", () => {
    expect(accessPanelSource).toContain("Continue with Google");
    expect(accessPanelSource).toContain("Continue with email");
    expect(accessPanelSource).toContain("Create account");
    expect(accessPanelSource).toContain("Material summary");
    expect(accessPanelSource).toContain("Quick practice");
    expect(accessPanelSource).toContain("Study plan");
  });

  it("does not reintroduce a visible Manus sign-in option", () => {
    expect(accessPanelSource).not.toContain("Sign in with Manus");
  });

  it("guides unknown email sign-ins into account creation without surfacing the raw API error", () => {
    expect(accessPanelSource).toContain('response.status === "account_not_found"');
    expect(accessPanelSource).toContain('setAccessMode("create-account")');
    expect(accessPanelSource).toContain(
      "We could not find an account for that email. Create an account to get started."
    );
    expect(accessPanelSource).not.toContain("No email account was found for these details.");
  });

  it("reveals the password-reset link only after the failed-password threshold", () => {
    expect(accessPanelSource).toContain("shouldOfferPasswordReset(failedPasswordAttempts)");
    expect(accessPanelSource).toContain("Forgot your password? Reset it by email");
    expect(accessPanelSource).toContain('changeAccessMode("password-reset")');
    expect(accessPanelSource).toContain("trpc.auth.verifyPasswordReset.useMutation");
  });

  it("uses shared show-or-hide controls and real-time strength feedback in account creation and reset", () => {
    expect(accessPanelSource).toContain("function PasswordField(");
    expect(accessPanelSource).toContain('aria-label={isVisible ? "Hide password" : "Show password"}');
    expect(accessPanelSource).toContain("showStrength");
    expect(accessPanelSource).toContain('id="create-account-password"');
    expect(accessPanelSource).toContain('id="password-reset-password"');
  });
});
