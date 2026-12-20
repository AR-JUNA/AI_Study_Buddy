import { describe, expect, it } from "vitest";
import {
  PASSWORD_RESET_PROMPT_THRESHOLD,
  passwordFailureMessage,
  shouldOfferPasswordReset,
} from "./passwordResetPrompt";

describe("password reset prompt", () => {
  it("appears only after four consecutive incorrect passwords", () => {
    expect(PASSWORD_RESET_PROMPT_THRESHOLD).toBe(4);
    expect(shouldOfferPasswordReset(3)).toBe(false);
    expect(shouldOfferPasswordReset(4)).toBe(true);
  });

  it("keeps the first three messages focused on retrying and offers secure recovery on the fourth", () => {
    expect(passwordFailureMessage(3)).toBe(
      "That password is not correct. Please try again."
    );
    expect(passwordFailureMessage(4)).toBe(
      "That password is not correct. You can reset it securely by email."
    );
  });
});
