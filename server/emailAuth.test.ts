import { describe, expect, it } from "vitest";
import {
  EMAIL_AUTH_LIMITS,
  EMAIL_SIGN_IN_STATUS,
  createOtp,
  hashOtp,
  hashPassword,
  isEmailAuthConfigured,
  normalizeEmail,
  verifyPassword,
} from "./emailAuth";

describe("email account authentication security", () => {
  it("normalizes email addresses before account and OTP comparisons", () => {
    expect(normalizeEmail("  Student@Example.COM ")).toBe("student@example.com");
  });

  it("creates six-digit verification codes and hashes them with the normalized email", () => {
    const otp = createOtp();
    expect(otp).toMatch(/^\d{6}$/);
    expect(hashOtp("Student@Example.com", "123456")).toBe(
      hashOtp("student@example.com", "123456")
    );
    expect(hashOtp("student@example.com", "123456")).not.toBe(
      hashOtp("student@example.com", "654321")
    );
  });

  it("uses salted password hashes that only validate the original password", async () => {
    const passwordHash = await hashPassword("study-buddy-password");
    expect(passwordHash).not.toContain("study-buddy-password");
    await expect(verifyPassword("study-buddy-password", passwordHash)).resolves.toBe(
      true
    );
    await expect(verifyPassword("incorrect-password", passwordHash)).resolves.toBe(
      false
    );
  });

  it("keeps first-time verification codes short-lived and rate-limited", () => {
    expect(EMAIL_AUTH_LIMITS.otpExpiryMs).toBe(10 * 60 * 1000);
    expect(EMAIL_AUTH_LIMITS.resendDelayMs).toBe(60 * 1000);
    expect(EMAIL_AUTH_LIMITS.maxOtpAttempts).toBe(5);
    expect(EMAIL_AUTH_LIMITS.maxOtpSends).toBe(5);
  });

  it("enables email entry only when both the sender and SendGrid key are configured", () => {
    expect(isEmailAuthConfigured({})).toBe(false);
    expect(
      isEmailAuthConfigured({ SENDGRID_API_KEY: "key-only" })
    ).toBe(false);
    expect(
      isEmailAuthConfigured({ SENDGRID_FROM_EMAIL: "hello@example.com" })
    ).toBe(false);
    expect(
      isEmailAuthConfigured({
        SENDGRID_API_KEY: "configured-key",
        SENDGRID_FROM_EMAIL: "hello@example.com",
      })
    ).toBe(true);
  });

  it("defines non-error outcomes for normal email sign-in recovery paths", () => {
    expect(EMAIL_SIGN_IN_STATUS).toEqual({
      signedIn: "signed_in",
      accountNotFound: "account_not_found",
      useGoogle: "use_google",
      invalidPassword: "invalid_password",
    });
  });
});
