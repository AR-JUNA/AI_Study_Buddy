type ErrorLike = { message?: string | null } | null | undefined;

export function getAIGenerationErrorMessage(error: ErrorLike) {
  const message = error?.message?.trim() ?? "";
  if (/usage exhausted|precondition failed|\"code\"\s*:\s*9|gemini invoke failed/i.test(message)) {
    return "AI generation is temporarily unavailable. Please try again later.";
  }
  return message || "We could not generate this study content right now. Please try again.";
}
