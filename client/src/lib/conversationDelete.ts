export function resolveConversationDeletion(input: {
  activeConversationId?: number;
  targetConversationId?: number;
  confirmed: boolean;
}) {
  const { activeConversationId, targetConversationId, confirmed } = input;
  if (!confirmed || !targetConversationId) {
    return {
      nextActiveConversationId: activeConversationId,
      deleteConversationId: undefined,
    };
  }
  return {
    nextActiveConversationId:
      activeConversationId === targetConversationId
        ? undefined
        : activeConversationId,
    deleteConversationId: targetConversationId,
  };
}
