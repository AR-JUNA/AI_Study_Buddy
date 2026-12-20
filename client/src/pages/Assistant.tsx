import { AIChatBox, type Message } from "@/components/AIChatBox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc";
import { resolveConversationDeletion } from "@/lib/conversationDelete";
import {
  BookOpenText,
  Check,
  Globe2,
  History,
  MessageCircle,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { EmptyState, PageHeader, SoftButton } from "./shared";

export default function Assistant() {
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const materials = trpc.materials.list.useQuery();
  const conversations = trpc.chat.list.useQuery();
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [conversationId, setConversationId] = useState<number | undefined>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState<{
    id: number;
    title: string;
  } | null>(null);
  const conversation = trpc.chat.history.useQuery(
    { conversationId: conversationId ?? 1 },
    { enabled: Boolean(conversationId) }
  );
  const transcribeVoice = trpc.voice.transcribe.useMutation();
  const deleteConversation = trpc.chat.delete.useMutation({
    onSuccess: async () => {
      await utils.chat.list.invalidate();
      toast.success("Conversation deleted");
    },
    onError: error => toast.error(error.message || "Could not delete conversation"),
  });
  const send = trpc.chat.send.useMutation({
    onSuccess: async response => {
      setConversationId(response.conversationId);
      setMessages(current => [
        ...current,
        {
          role: "assistant",
          content: response.answer,
          sources: response.sources,
        },
      ]);
      await utils.chat.list.invalidate();
    },
    onError: error => toast.error(error.message || "The assistant could not reply."),
  });

  useEffect(() => {
    if (materials.data?.length && !selectedIds.length)
      setSelectedIds(
        materials.data
          .filter(material => material.status === "ready")
          .slice(0, 3)
          .map(material => material.id)
      );
  }, [materials.data, selectedIds.length]);

  useEffect(() => {
    if (!conversation.data) return;
    setSelectedIds(conversation.data.materialIds);
    setMessages(
      conversation.data.messages.map(message => ({
        role: message.role,
        content: message.content,
        sources: message.sources,
      }))
    );
  }, [conversation.data]);

  const toggleMaterial = (id: number) =>
    setSelectedIds(current =>
      current.includes(id)
        ? current.filter(item => item !== id)
        : [...current, id].slice(0, 5)
    );

  const startNewConversation = () => {
    setConversationId(undefined);
    setMessages([]);
  };

  const confirmConversationDelete = () => {
    const result = resolveConversationDeletion({
      activeConversationId: conversationId,
      targetConversationId: conversationToDelete?.id,
      confirmed: true,
    });
    if (!result.deleteConversationId) return;
    setConversationId(result.nextActiveConversationId);
    if (!result.nextActiveConversationId) setMessages([]);
    setConversationToDelete(null);
    deleteConversation.mutate({ conversationId: result.deleteConversationId });
  };

  const readyMaterials =
    materials.data?.filter(material => material.status === "ready") ?? [];

  return (
    <div className="min-h-screen bg-[#f8faf9]">
      <PageHeader
        eyebrow="Your academic companion"
        title="Ask with context. Search with sources."
        description="Use your selected study materials for grounded answers, or enable online search for current information with linked sources."
        action={
          <SoftButton onClick={() => setLocation("/materials")}>
            <BookOpenText className="mr-2 h-4 w-4" />
            Manage materials
          </SoftButton>
        }
      />
      <div className="grid gap-5 px-6 py-6 sm:px-10 xl:grid-cols-[280px_1fr]">
        <aside className="space-y-4 xl:sticky xl:top-6 xl:h-fit">
          <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base text-foreground">
                  <History className="h-4 w-4 text-[#2d8476]" />
                  Conversations
                </CardTitle>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Continue a saved study chat.
                </p>
              </div>
              <Button
                type="button"
                size="icon"
                variant="outline"
                onClick={startNewConversation}
                className="h-8 w-8 rounded-lg"
                aria-label="Start a new conversation"
                title="New conversation"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-1">
              {conversations.data?.length ? (
                conversations.data.map(item => (
                  <div
                    key={item.id}
                    className={`group flex items-center gap-1 rounded-xl p-1 transition ${conversationId === item.id ? "bg-[#e0f0ed]" : "hover:bg-muted"}`}
                  >
                    <button
                      type="button"
                      onClick={() => setConversationId(item.id)}
                      className="min-w-0 flex-1 rounded-lg px-2.5 py-2 text-left"
                    >
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {item.title}
                      </span>
                      <span className="mt-1 block text-[11px] text-muted-foreground">
                        {new Date(item.updatedAt).toLocaleDateString()}
                      </span>
                    </button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        setConversationToDelete({ id: item.id, title: item.title })
                      }
                      disabled={deleteConversation.isPending}
                      className="h-8 w-8 shrink-0 rounded-lg text-muted-foreground opacity-100 hover:bg-destructive/10 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))
              ) : (
                <p className="rounded-xl bg-muted/50 p-3 text-xs leading-5 text-muted-foreground">
                  New conversations are saved here after your first question.
                </p>
              )}
            </CardContent>
          </Card>

          {materials.isLoading ? (
            <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
              <CardHeader>
                <Skeleton className="h-5 w-28" />
                <Skeleton className="mt-2 h-3 w-44" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </CardContent>
            </Card>
          ) : readyMaterials.length ? (
            <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base text-foreground">
                      Study context
                    </CardTitle>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      Choose up to five resources.
                    </p>
                  </div>
                  <Sparkles className="h-5 w-5 text-[#6e9f96]" />
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                {readyMaterials.map(material => (
                  <label
                    key={material.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl p-3 transition ${selectedIds.includes(material.id) ? "bg-[#e0f0ed]" : "hover:bg-muted"}`}
                  >
                    <Checkbox
                      checked={selectedIds.includes(material.id)}
                      onCheckedChange={() => toggleMaterial(material.id)}
                      className="border-[#b7d3ce] data-[state=checked]:border-[#2d8476] data-[state=checked]:bg-[#2d8476]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {material.title}
                      </span>
                      <span className="mt-1 block truncate text-[11px] text-muted-foreground">
                        {material.fileName}
                      </span>
                    </span>
                    {selectedIds.includes(material.id) && (
                      <Check className="h-4 w-4 text-[#2d8476]" />
                    )}
                  </label>
                ))}
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              icon={<BookOpenText className="h-5 w-5" />}
              title="No study material yet"
              description="You can still search online, or add course materials for grounded answers."
              action={
                <SoftButton size="sm" onClick={() => setLocation("/materials")}>
                  Open materials
                </SoftButton>
              }
            />
          )}
        </aside>

        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e1ebe9] bg-white px-4 py-3 shadow-[0_6px_18px_rgba(42,54,71,0.03)]">
            <div>
              <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Search className="h-4 w-4 text-[#2d8476]" />
                Online search
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Retrieve timely context and linked sources for this conversation.
              </p>
            </div>
            <Button
              type="button"
              variant={webSearchEnabled ? "default" : "outline"}
              onClick={() => setWebSearchEnabled(current => !current)}
              aria-pressed={webSearchEnabled}
              className={webSearchEnabled ? "bg-[#183b46] text-white hover:bg-[#234e59]" : ""}
            >
              <Globe2 className="mr-2 h-4 w-4" />
              {webSearchEnabled ? "Search enabled" : "Enable search"}
            </Button>
          </div>
          <AIChatBox
            onTranscribe={async audio =>
              (await transcribeVoice.mutateAsync(audio)).text
            }
            messages={messages}
            onSendMessage={content => {
              if (!selectedIds.length && !webSearchEnabled) {
                toast.error(
                  "Select a study material or enable online search before sending a question."
                );
                return false;
              }
              setMessages(current => [...current, { role: "user", content }]);
              send.mutate({
                conversationId,
                materialIds: selectedIds,
                message: content,
                webSearch: webSearchEnabled,
              });
              return true;
            }}
            isLoading={send.isPending || conversation.isFetching}
            height="650px"
            emptyStateMessage={
              webSearchEnabled
                ? "Online search is ready for your question."
                : "Select course materials or enable online search to begin."
            }
            suggestedPrompts={
              webSearchEnabled
                ? [
                    "What are the latest developments in this topic?",
                    "Find a simple, reliable explanation of this concept.",
                    "Compare recent perspectives on this question.",
                  ]
                : [
                    "Explain the main idea in simple terms.",
                    "What should I memorize before an exam?",
                    "Quiz me on the most important concepts.",
                  ]
            }
            className="rounded-xl border-[#e1ebe9] shadow-[0_6px_18px_rgba(42,54,71,0.035)]"
          />
        </div>
      </div>
      <AlertDialog
        open={Boolean(conversationToDelete)}
        onOpenChange={open => {
          if (!open) setConversationToDelete(null);
        }}
      >
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              {conversationToDelete
                ? `“${conversationToDelete.title}” and its saved messages will be permanently removed from your study workspace.`
                : "This conversation and its saved messages will be permanently removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteConversation.isPending}>
              Keep conversation
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmConversationDelete}
              disabled={deleteConversation.isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {deleteConversation.isPending ? "Deleting…" : "Delete conversation"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
