export type MaterialDeletionQueries = {
  cancelSummary: (materialId: number) => Promise<unknown> | unknown;
  cancelFlashcards: (materialId: number) => Promise<unknown> | unknown;
  clearSummary: (materialId: number) => void;
  clearFlashcards: (materialId: number) => void;
};

export async function prepareMaterialDeletion(input: {
  activeMaterialId: number | null;
  materialId: number;
  queries: MaterialDeletionQueries;
}) {
  const { activeMaterialId, materialId, queries } = input;
  await Promise.all([
    queries.cancelSummary(materialId),
    queries.cancelFlashcards(materialId),
  ]);
  queries.clearSummary(materialId);
  queries.clearFlashcards(materialId);
  return {
    nextSelectedId:
      activeMaterialId === materialId ? null : activeMaterialId,
    pendingDeletionId: materialId,
  };
}
