import { describe, expect, it } from "vitest";
import { resolveConversationDeletion } from "./conversationDelete";

describe("conversation deletion state", () => {
  it("keeps the selected conversation when deletion is cancelled", () => {
    expect(
      resolveConversationDeletion({
        activeConversationId: 9,
        targetConversationId: 9,
        confirmed: false,
      })
    ).toEqual({ nextActiveConversationId: 9, deleteConversationId: undefined });
  });

  it("deletes a confirmed conversation and clears it when it is selected", () => {
    expect(
      resolveConversationDeletion({
        activeConversationId: 9,
        targetConversationId: 9,
        confirmed: true,
      })
    ).toEqual({ nextActiveConversationId: undefined, deleteConversationId: 9 });
  });

  it("preserves the active conversation when a different history item is confirmed for deletion", () => {
    expect(
      resolveConversationDeletion({
        activeConversationId: 9,
        targetConversationId: 4,
        confirmed: true,
      })
    ).toEqual({ nextActiveConversationId: 9, deleteConversationId: 4 });
  });
});
