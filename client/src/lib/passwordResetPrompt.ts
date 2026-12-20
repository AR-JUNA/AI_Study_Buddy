export const PASSWORD_RESET_PROMPT_THRESHOLD = 4;

export function shouldOfferPasswordReset(failedAttempts: number) {
  return failedAttempts >= PASSWORD_RESET_PROMPT_THRESHOLD;
}

export function passwordFailureMessage(failedAttempts: number) {
  return shouldOfferPasswordReset(failedAttempts)
    ? "That password is not correct. You can reset it securely by email."
    : "That password is not correct. Please try again.";
}
