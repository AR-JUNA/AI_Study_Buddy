import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MaterialSummaryTabContent } from "@/components/MaterialSummaryTabContent";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { getFlashcardErrorState } from "@/lib/flashcardError";
import { getAIGenerationErrorMessage } from "@/lib/aiGenerationError";
import { prepareMaterialDeletion } from "@/lib/materialDeletion";
import { selectActiveMaterial } from "@/lib/materialSelection";
import { trpc } from "@/lib/trpc";
import {
  BookOpenText,
  Check,
  FileText,
  FileUp,
  Layers3,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";
import {
  EmptyState,
  OutlineButton,
  PageHeader,
  SoftButton,
  formatShortDate,
} from "./shared";

const MAX_STANDARD_FILE_BYTES = 8 * 1024 * 1024;
const MAX_PDF_FILE_BYTES = 50 * 1024 * 1024;
const ACCEPTED =
  ".txt,.md,.csv,.json,.pdf,.docx, text/plain, text/markdown, text/csv, application/json, application/pdf, application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const QUIZ_LENGTH_OPTIONS = [10, 15, 20, 25, 30] as const;

function isPdfFile(file: File) {
  return (
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  );
}

function getUploadLimit(file: File) {
  return isPdfFile(file) ? MAX_PDF_FILE_BYTES : MAX_STANDARD_FILE_BYTES;
}

export default function Materials() {
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const materials = trpc.materials.list.useQuery();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [pendingDeletionId, setPendingDeletionId] = useState<number | null>(
    null
  );
  const [quizLength, setQuizLength] = useState(20);
  const selectedMaterial = selectActiveMaterial(
    materials.data,
    selectedId,
    pendingDeletionId
  );
  const activeId = selectedMaterial?.id ?? 0;
  const summary = trpc.ai.latestSummary.useQuery(
    { materialId: activeId },
    { enabled: Boolean(activeId) }
  );
  const flashcards = trpc.ai.flashcards.useQuery(
    { materialId: activeId },
    {
      enabled: Boolean(activeId),
      retry: 2,
      retryDelay: attempt => Math.min(750 * 2 ** attempt, 3_000),
    }
  );
  const flashcardError = flashcards.error
    ? getFlashcardErrorState(flashcards.error)
    : null;
  const upload = trpc.materials.upload.useMutation({
    onSuccess: material => {
      setSelectedId(material.id);
      void materials.refetch();
    },
  });
  const remove = trpc.materials.delete.useMutation({
    onMutate: async ({ materialId }) => {
      const deletionState = await prepareMaterialDeletion({
        activeMaterialId: selectedMaterial?.id ?? null,
        materialId,
        queries: {
          cancelSummary: id => utils.ai.latestSummary.cancel({ materialId: id }),
          cancelFlashcards: id => utils.ai.flashcards.cancel({ materialId: id }),
          clearSummary: id =>
            utils.ai.latestSummary.setData({ materialId: id }, undefined),
          clearFlashcards: id =>
            utils.ai.flashcards.setData({ materialId: id }, []),
        },
      });
      setSelectedId(deletionState.nextSelectedId);
      setPendingDeletionId(deletionState.pendingDeletionId);
    },
    onSuccess: async (_result, { materialId }) => {
      setSelectedId(null);
      utils.materials.list.setData(undefined, current =>
        current?.filter(material => material.id !== materialId)
      );
      await utils.materials.list.invalidate();
    },
    onError: error =>
      toast.error(error.message || "The material could not be deleted."),
    onSettled: () => setPendingDeletionId(null),
  });
  const summarize = trpc.ai.summarize.useMutation({
    onSuccess: result => {
      if (result.source === "gemini")
        toast.success("Your summary was generated with Gemini.");
      if (result.source === "fallback")
        toast.message(
          "AI generation is unavailable, so we created a source-based study guide instead."
        );
      void summary.refetch();
    },
    onError: error => toast.error(getAIGenerationErrorMessage(error)),
  });
  const generateFlashcards = trpc.ai.generateFlashcards.useMutation({
    onSuccess: () => flashcards.refetch(),
  });
  const generateQuiz = trpc.quizzes.generate.useMutation({
    onSuccess: quiz => setLocation(`/quiz/${quiz.id}`),
  });

  return (
    <div className="min-h-screen bg-[#f8faf9]">
      <PageHeader
        eyebrow="Knowledge base"
        title="Your study materials."
        description="Bring your course content into one place. The assistant only uses materials you own and select."
        action={
          <UploadDialog
            isPending={upload.isPending}
            onUpload={input => upload.mutate(input)}
          />
        }
      />
      <div className="grid gap-5 px-6 py-6 sm:px-10 xl:grid-cols-[300px_1fr]">
        <Card className="h-fit rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)] xl:sticky xl:top-6">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-semibold text-[#183b46]">
                Library
              </CardTitle>
              <p className="mt-1 text-xs text-[#91a19f]">
                {materials.data?.length ?? 0} resources
              </p>
            </div>
            <BookOpenText className="h-5 w-5 text-[#6e9f96]" />
          </CardHeader>
          <CardContent className="space-y-2">
            {materials.isLoading ? (
              Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-16 rounded-xl" />
              ))
            ) : materials.data?.length ? (
              materials.data.map(material => (
                <button
                  key={material.id}
                  onClick={() => setSelectedId(material.id)}
                  className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition ${material.id === activeId ? "bg-[#e0f0ed]" : "hover:bg-[#f5f9f8]"}`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${material.id === activeId ? "bg-white text-[#2d8476]" : "bg-[#edf2f4] text-[#71878d]"}`}
                  >
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#315962]">
                      {material.title}
                    </p>
                    <p className="mt-1 truncate text-[11px] text-[#8aa09f]">
                      {formatShortDate(material.createdAt)} · {material.status}
                    </p>
                  </div>
                  {material.id === activeId && (
                    <Check className="h-4 w-4 shrink-0 text-[#2d8476]" />
                  )}
                </button>
              ))
            ) : (
              <EmptyState
                icon={<FileUp className="h-5 w-5" />}
                title="Nothing here yet"
                description="Upload your first resource to unlock your study workspace."
                action={
                  <UploadDialog
                    compact
                    isPending={upload.isPending}
                    onUpload={input => upload.mutate(input)}
                  />
                }
              />
            )}
          </CardContent>
        </Card>

        {selectedMaterial ? (
          <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
            <CardHeader className="flex flex-col gap-4 border-b border-[#edf2f1] pb-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#e0f0ed] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#28776d]">
                    {selectedMaterial.status}
                  </span>
                  <span className="text-xs text-[#91a19f]">
                    {selectedMaterial.fileName}
                  </span>
                </div>
                <h2 className="mt-4 truncate text-2xl font-semibold tracking-tight text-[#183b46]">
                  {selectedMaterial.title}
                </h2>
                <p className="mt-2 text-sm text-[#829394]">
                  Uploaded {formatShortDate(selectedMaterial.createdAt)} ·{" "}
                  {Math.ceil(selectedMaterial.fileSize / 1024)} KB of focused
                  context
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-xl border-[#f0d8d5] text-[#b05c4f] hover:bg-[#fdf2f0]"
                  onClick={() =>
                    remove.mutate({ materialId: selectedMaterial.id })
                  }
                  disabled={remove.isPending}
                  aria-label="Delete material"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <SoftButton
                  onClick={() =>
                    summarize.mutate({ materialId: selectedMaterial.id })
                  }
                  disabled={
                    summarize.isPending || selectedMaterial.status !== "ready"
                  }
                >
                  {summarize.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="mr-2 h-4 w-4" />
                  )}
                  Generate summary
                </SoftButton>
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <Tabs defaultValue="summary">
                <TabsList className="mb-6 grid w-full max-w-md grid-cols-3 rounded-xl bg-[#f0f6f4] p-1">
                  <TabsTrigger
                    value="summary"
                    className="rounded-lg text-xs data-[state=active]:bg-white data-[state=active]:text-[#183b46]"
                  >
                    Summary
                  </TabsTrigger>
                  <TabsTrigger
                    value="flashcards"
                    className="rounded-lg text-xs data-[state=active]:bg-white data-[state=active]:text-[#183b46]"
                  >
                    Flashcards
                  </TabsTrigger>
                  <TabsTrigger
                    value="quiz"
                    className="rounded-lg text-xs data-[state=active]:bg-white data-[state=active]:text-[#183b46]"
                  >
                    Quiz
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="summary" className="mt-0">
                  <MaterialSummaryTabContent
                    isLoading={summary.isLoading}
                    content={summary.data?.content}
                    isGenerating={summarize.isPending}
                    onGenerate={() =>
                      summarize.mutate({ materialId: selectedMaterial.id })
                    }
                  />
                </TabsContent>
                <TabsContent value="flashcards" className="mt-0">
                  <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <p className="text-sm text-[#829394]">
                      Review concepts with quick prompts built from this
                      material.
                    </p>
                    <SoftButton
                      size="sm"
                      onClick={() =>
                        generateFlashcards.mutate({
                          materialId: selectedMaterial.id,
                          count: 8,
                        })
                      }
                      disabled={generateFlashcards.isPending}
                    >
                      {generateFlashcards.isPending ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Layers3 className="mr-2 h-4 w-4" />
                      )}
                      Generate flashcards
                    </SoftButton>
                  </div>
                  {flashcards.isLoading ? (
                    <Skeleton className="h-56 rounded-xl" />
                  ) : flashcards.isError ? (
                    <EmptyState
                      icon={<Layers3 className="h-5 w-5" />}
                      title={flashcardError?.title ?? "Flashcards could not load"}
                      description={
                        flashcardError?.description ??
                        "Please try again when your connection is stable."
                      }
                      action={
                        flashcardError?.canRetry ? (
                          <SoftButton
                            size="sm"
                            onClick={() => flashcards.refetch()}
                          >
                            Retry loading
                          </SoftButton>
                        ) : undefined
                      }
                    />
                  ) : flashcards.data?.length ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      {flashcards.data.slice(0, 8).map(card => (
                        <Flashcard
                          key={card.id}
                          question={card.question}
                          answer={card.answer}
                          difficulty={card.difficulty}
                        />
                      ))}
                    </div>
                  ) : (
                    <EmptyState
                      icon={<Layers3 className="h-5 w-5" />}
                      title="Build your first flashcard set"
                      description="The AI will turn the most important concepts in this resource into review prompts."
                      action={
                        <SoftButton
                          size="sm"
                          onClick={() =>
                            generateFlashcards.mutate({
                              materialId: selectedMaterial.id,
                              count: 8,
                            })
                          }
                        >
                          Generate flashcards
                        </SoftButton>
                      }
                    />
                  )}
                </TabsContent>
                <TabsContent value="quiz" className="mt-0">
                  <div className="rounded-2xl bg-[#fbf4e9] p-6">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#9b7247]">
                      <Trophy className="h-5 w-5" />
                    </div>
                    <h3 className="mt-5 text-lg font-semibold text-[#183b46]">
                      Test your understanding.
                    </h3>
                    <p className="mt-2 max-w-xl text-sm leading-6 text-[#806f5d]">
                      Choose between 10 and 30 grounded multiple-choice
                      questions, then see your score and explanations for every
                      answer.
                    </p>
                    <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
                      <label className="block max-w-[13rem] text-xs font-semibold uppercase tracking-[0.14em] text-[#806f5d]">
                        Question count
                        <Select
                          value={String(quizLength)}
                          onValueChange={value => setQuizLength(Number(value))}
                        >
                          <SelectTrigger className="mt-2 h-11 rounded-xl border-[#e4d5c0] bg-white text-sm font-medium normal-case tracking-normal text-[#183b46]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {QUIZ_LENGTH_OPTIONS.map(option => (
                              <SelectItem key={option} value={String(option)}>
                                {option} questions
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </label>
                      <span className="pb-2 text-xs leading-5 text-[#806f5d]">
                        Default: 20. You can change this before each quiz.
                      </span>
                    </div>
                    <SoftButton
                      className="mt-5 bg-[#795d3c] hover:bg-[#60472d]"
                      onClick={() =>
                        generateQuiz.mutate({
                          materialId: selectedMaterial.id,
                          count: quizLength,
                        })
                      }
                      disabled={generateQuiz.isPending}
                    >
                      {generateQuiz.isPending ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Trophy className="mr-2 h-4 w-4" />
                      )}
                      Generate {quizLength}-question quiz
                    </SoftButton>
                    {generateQuiz.error && (
                      <p
                        className="mt-3 max-w-xl text-xs leading-5 text-[#9a5b4b]"
                        role="alert"
                      >
                        We could not generate this {quizLength}-question quiz
                        yet. Please try again; it is built in smaller grounded
                        batches to keep every question grounded in your
                        material.
                      </p>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        ) : (
          <EmptyState
            icon={<FileText className="h-5 w-5" />}
            title="Select a material to begin"
            description="Choose a resource from your library or upload a new one to start working with your study content."
            action={
              <UploadDialog
                compact
                isPending={upload.isPending}
                onUpload={input => upload.mutate(input)}
              />
            }
          />
        )}
      </div>
    </div>
  );
}

function UploadDialog({
  onUpload,
  isPending,
  compact = false,
}: {
  onUpload: (input: {
    title?: string;
    fileName: string;
    mimeType: string;
    base64: string;
  }) => void;
  isPending: boolean;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const submit = async () => {
    if (!file) {
      setError("Choose a file first.");
      return;
    }
    if (file.size > getUploadLimit(file)) {
      setError(
        isPdfFile(file)
          ? "PDF uploads can be up to 50 MB."
          : "Keep this file under 8 MB."
      );
      return;
    }
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    onUpload({
      title: title.trim() || undefined,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      base64,
    });
    setOpen(false);
    setTitle("");
    setFile(null);
    setError("");
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {compact ? (
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl border-[#cfe0dd] bg-white text-[#315962]"
          >
            <Plus className="mr-2 h-4 w-4" />
            Upload
          </Button>
        ) : (
          <SoftButton>
            <Plus className="mr-2 h-4 w-4" />
            Upload material
          </SoftButton>
        )}
      </DialogTrigger>
      <DialogContent className="rounded-2xl border-[#e3ecea] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl text-[#183b46]">
            Add study material
          </DialogTitle>
          <DialogDescription className="text-[#829394]">
            Upload a text, PDF, or DOCX file. The content will stay scoped to
            your account.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5 pt-3">
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-[#78909c]">
              Title{" "}
              <span className="font-normal normal-case tracking-normal text-[#a5b2b2]">
                (optional)
              </span>
            </label>
            <Input
              value={title}
              onChange={event => setTitle(event.target.value)}
              placeholder="e.g. Introduction to microeconomics"
              className="h-11 rounded-xl border-[#d8e5e2]"
            />
          </div>
          <button
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-[#b9d8d2] bg-[#f6fbf9] px-5 py-8 text-center transition hover:bg-[#edf7f4]"
          >
            <FileUp className="h-7 w-7 text-[#2d8476]" />
            <span className="mt-3 text-sm font-semibold text-[#315962]">
              {file?.name ?? "Choose a file"}
            </span>
            <span className="mt-1 text-xs text-[#8aa09f]">
              PDF up to 50 MB · other supported files up to 8 MB
            </span>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED}
              className="hidden"
              onChange={event => setFile(event.target.files?.[0] ?? null)}
            />
          </button>
          {error && <p className="text-sm text-[#b05c4f]">{error}</p>}
          <SoftButton
            className="h-11 w-full"
            onClick={submit}
            disabled={isPending}
          >
            {isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <FileUp className="mr-2 h-4 w-4" />
            )}
            {isPending ? "Processing material..." : "Add to library"}
          </SoftButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Flashcard({
  question,
  answer,
  difficulty,
}: {
  question: string;
  answer: string;
  difficulty: string;
}) {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      onClick={() => setFlipped(value => !value)}
      className="min-h-[180px] rounded-2xl border border-[#e3ecea] bg-[#fbfdfc] p-5 text-left transition hover:-translate-y-0.5 hover:border-[#b9d8d2] hover:shadow-sm"
    >
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-[#edf5f3] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#6e9f96]">
          {flipped ? "Answer" : "Question"}
        </span>
        <span className="text-[10px] font-semibold capitalize text-[#a0b2b2]">
          {difficulty}
        </span>
      </div>
      <p className="mt-7 text-sm font-semibold leading-6 text-[#315962]">
        {flipped ? answer : question}
      </p>
      <p className="mt-6 text-[11px] text-[#9bacaa]">Click to flip</p>
    </button>
  );
}
