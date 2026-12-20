import { describe, expect, it, vi } from "vitest";
import { prepareMaterialDeletion } from "./materialDeletion";

describe("material deletion query orchestration", () => {
  it("cancels and clears dependent queries before removing the active material", async () => {
    const cancelSummary = vi.fn(async () => undefined);
    const cancelFlashcards = vi.fn(async () => undefined);
    const clearSummary = vi.fn();
    const clearFlashcards = vi.fn();

    await expect(
      prepareMaterialDeletion({
        activeMaterialId: 90001,
        materialId: 90001,
        queries: {
          cancelSummary,
          cancelFlashcards,
          clearSummary,
          clearFlashcards,
        },
      })
    ).resolves.toEqual({ nextSelectedId: null, pendingDeletionId: 90001 });

    expect(cancelSummary).toHaveBeenCalledWith(90001);
    expect(cancelFlashcards).toHaveBeenCalledWith(90001);
    expect(clearSummary).toHaveBeenCalledWith(90001);
    expect(clearFlashcards).toHaveBeenCalledWith(90001);
    expect(clearSummary.mock.invocationCallOrder[0]).toBeGreaterThan(
      cancelSummary.mock.invocationCallOrder[0]
    );
  });

  it("preserves an unrelated active selection while deleting another material", async () => {
    const noOp = vi.fn();
    await expect(
      prepareMaterialDeletion({
        activeMaterialId: 120001,
        materialId: 90001,
        queries: {
          cancelSummary: noOp,
          cancelFlashcards: noOp,
          clearSummary: noOp,
          clearFlashcards: noOp,
        },
      })
    ).resolves.toEqual({ nextSelectedId: 120001, pendingDeletionId: 90001 });
  });
});
