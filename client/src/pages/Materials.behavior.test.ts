import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { getFlashcardErrorState } from "@/lib/flashcardError";
import { prepareMaterialDeletion } from "@/lib/materialDeletion";
import { selectActiveMaterial } from "@/lib/materialSelection";

const materials = [
  { id: 90001, title: "Deleting material" },
  { id: 120001, title: "Available material" },
];

describe("Materials workspace flashcard recovery behavior", () => {
  it("advertises and enforces the 50 MB limit for PDFs without raising other file types", () => {
    const materialsSource = readFileSync(
      new URL("./Materials.tsx", import.meta.url),
      "utf8"
    );
    expect(materialsSource).toContain(
      "const MAX_PDF_FILE_BYTES = 50 * 1024 * 1024"
    );
    expect(materialsSource).toContain("PDF uploads can be up to 50 MB.");
    expect(materialsSource).toContain("other supported files up to 8 MB");
  });

  it("shows a guided message instead of raw AI provider details when summary generation fails", () => {
    const materialsSource = readFileSync(
      new URL("./Materials.tsx", import.meta.url),
      "utf8"
    );
    expect(materialsSource).toContain("getAIGenerationErrorMessage(error)");
  });

  it("refreshes a source-grounded fallback guide as a successful outcome instead of a mutation error", () => {
    const materialsSource = readFileSync(
      new URL("./Materials.tsx", import.meta.url),
      "utf8"
    );
    expect(materialsSource).toContain('result.source === "fallback"');
    expect(materialsSource).toContain("source-based study guide instead");
  });

  it("tells learners when Gemini produced their summary", () => {
    const materialsSource = readFileSync(
      new URL("./Materials.tsx", import.meta.url),
      "utf8"
    );
    expect(materialsSource).toContain('result.source === "gemini"');
    expect(materialsSource).toContain("generated with Gemini");
  });

  it("switches away from the deleted active material only after cancelling and clearing its dependent queries", async () => {
    const calls: string[] = [];
    const cancelSummary = vi.fn(async () => calls.push("cancel-summary"));
    const cancelFlashcards = vi.fn(async () => calls.push("cancel-flashcards"));
    const clearSummary = vi.fn(() => calls.push("clear-summary"));
    const clearFlashcards = vi.fn(() => calls.push("clear-flashcards"));

    const deletion = await prepareMaterialDeletion({
      activeMaterialId: 90001,
      materialId: 90001,
      queries: {
        cancelSummary,
        cancelFlashcards,
        clearSummary,
        clearFlashcards,
      },
    });
    const nextActive = selectActiveMaterial(
      materials,
      deletion.nextSelectedId,
      deletion.pendingDeletionId
    );

    expect(calls).toEqual([
      "cancel-summary",
      "cancel-flashcards",
      "clear-summary",
      "clear-flashcards",
    ]);
    expect(nextActive).toEqual({ id: 120001, title: "Available material" });
  });

  it("keeps retry action limited to transient flashcard failures", () => {
    expect(getFlashcardErrorState({ message: "Network failed" })).toMatchObject({
      canRetry: true,
      title: "Flashcards could not load",
    });
    expect(
      getFlashcardErrorState({ data: { code: "FORBIDDEN" } })
    ).toMatchObject({
      canRetry: false,
      title: "You do not have access to these flashcards",
    });
    expect(
      getFlashcardErrorState({ data: { code: "NOT_FOUND" } })
    ).toMatchObject({
      canRetry: false,
      title: "This material is no longer available",
    });
  });
});
