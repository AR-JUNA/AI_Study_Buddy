type FlashcardQueryError = {
  data?: { code?: string } | null;
  message?: string;
};

export function getFlashcardErrorState(error: FlashcardQueryError) {
  switch (error.data?.code) {
    case "FORBIDDEN":
      return {
        title: "You do not have access to these flashcards",
        description:
          "Choose a material from your own library, then try again.",
        canRetry: false,
      };
    case "NOT_FOUND":
      return {
        title: "This material is no longer available",
        description:
          "It may have been deleted. Choose another resource from your library.",
        canRetry: false,
      };
    case "BAD_REQUEST":
      return {
        title: "Flashcards could not be loaded for this material",
        description:
          error.message || "Review the selected material and try again.",
        canRetry: false,
      };
    default:
      return {
        title: "Flashcards could not load",
        description:
          "Your flashcard set is safe. Please try again when your connection is stable.",
        canRetry: true,
      };
  }
}
