import { describe, expect, it } from "vitest";
import { getFlashcardErrorState } from "./flashcardError";

describe("flashcard error recovery state", () => {
  it("preserves ownership failures rather than offering a misleading retry", () => {
    expect(getFlashcardErrorState({ data: { code: "FORBIDDEN" } })).toEqual({
      title: "You do not have access to these flashcards",
      description:
        "Choose a material from your own library, then try again.",
      canRetry: false,
    });
  });

  it("identifies a deleted or missing material without masking the data issue", () => {
    expect(getFlashcardErrorState({ data: { code: "NOT_FOUND" } })).toEqual({
      title: "This material is no longer available",
      description:
        "It may have been deleted. Choose another resource from your library.",
      canRetry: false,
    });
  });

  it("offers a retry only for transient or unknown query failures", () => {
    expect(getFlashcardErrorState({ message: "Database unavailable" })).toEqual({
      title: "Flashcards could not load",
      description:
        "Your flashcard set is safe. Please try again when your connection is stable.",
      canRetry: true,
    });
  });
});
