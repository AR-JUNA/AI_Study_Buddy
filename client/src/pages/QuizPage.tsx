import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import { useQuizSession } from "@/contexts/QuizSessionContext";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  CircleX,
  Clock3,
  Copy,
  Download,
  Loader2,
  Share2,
  Trophy,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { PageHeader, SoftButton } from "./shared";
import { downloadQuizPdf } from "@/lib/pdf";
import { scrollToQuizResults } from "@/lib/quizResults";
import {
  formatQuestionTime,
  formatQuizTime,
  getQuizDeadline,
  getQuizTimerStorageKey,
  startQuizTimer,
} from "@/lib/quizTimer";

export default function QuizPage() {
  const [, params] = useRoute("/quiz/:id");
  const [, setLocation] = useLocation();
  const quizId = Number(params?.id ?? 0);
  const quiz = trpc.quizzes.get.useQuery(
    { quizId },
    { enabled: Boolean(quizId) }
  );
  const submit = trpc.quizzes.submit.useMutation();
  const shareResult = trpc.quizzes.shareResult.useMutation();
  const { registerQuizSession, requestNavigation } = useQuizSession();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [questionTimings, setQuestionTimings] = useState<
    Record<string, number>
  >({});
  const [submitted, setSubmitted] = useState<any>(null);
  const [shareUrl, setShareUrl] = useState("");
  const [shareCopied, setShareCopied] = useState(false);
  const [isStopDialogOpen, setIsStopDialogOpen] = useState(false);
  const [stopDestination, setStopDestination] = useState("");
  const [stoppedEarly, setStoppedEarly] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(0);
  const [timerExpired, setTimerExpired] = useState(false);
  const answersRef = useRef<Record<string, string>>({});
  const questionTimingsRef = useRef<Record<string, number>>({});
  const questionCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const activeQuestionRef = useRef<string | null>(null);
  const questionTimingCleanupRef = useRef<(() => void) | null>(null);
  const stopRequestedRef = useRef(false);
  const timerCleanupRef = useRef<(() => void) | null>(null);
  const submitRef = useRef(submit);
  const total = quiz.data?.questions.length ?? 0;
  const answered = Object.keys(answers).length;
  const timerStorageKey = getQuizTimerStorageKey(quizId);

  const handleRequestStop = useCallback((destination: string) => {
    setStopDestination(destination);
    setIsStopDialogOpen(true);
  }, []);

  const leaveQuiz = useCallback(
    (destination: string) => {
      if (!requestNavigation(destination)) setLocation(destination);
    },
    [requestNavigation, setLocation]
  );

  useEffect(() => {
    if (!quiz.data || submitted) return;
    return registerQuizSession(quizId, handleRequestStop);
  }, [handleRequestStop, quiz.data, quizId, registerQuizSession, submitted]);

  useEffect(() => {
    if (!quiz.data || submitted) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [quiz.data, submitted]);

  useEffect(() => {
    if (!submitted) return;
    const animationFrame = window.requestAnimationFrame(() => {
      scrollToQuizResults();
    });
    return () => window.cancelAnimationFrame(animationFrame);
  }, [submitted]);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    questionTimingsRef.current = questionTimings;
  }, [questionTimings]);

  useEffect(() => {
    submitRef.current = submit;
  }, [submit]);

  const stopTimer = useCallback(() => {
    timerCleanupRef.current?.();
    timerCleanupRef.current = null;
  }, []);

  const stopQuestionTiming = useCallback(() => {
    questionTimingCleanupRef.current?.();
    questionTimingCleanupRef.current = null;
  }, []);

  const submitQuiz = useCallback(
    (answerState = answersRef.current) => {
      if (submitRef.current.isPending) return;
      stopTimer();
      stopQuestionTiming();

      submitRef.current.mutate(
        {
          quizId,
          answers: answerState,
          questionTimings: questionTimingsRef.current,
        },
        {
          onSuccess: result => {
            window.sessionStorage.removeItem(timerStorageKey);
            setIsStopping(false);
            setStoppedEarly(stopRequestedRef.current);
            stopRequestedRef.current = false;
            setSubmitted(result);
          },
          onError: () => {
            setIsStopping(false);
          },
        }
      );
    },
    [quizId, stopQuestionTiming, stopTimer, timerStorageKey]
  );

  const stopQuiz = useCallback(() => {
    if (submitRef.current.isPending) return;
    setIsStopDialogOpen(false);
    setIsStopping(true);
    stopRequestedRef.current = true;
    submitQuiz();
  }, [submitQuiz]);

  useEffect(() => {
    if (!quiz.data || submitted || total < 1) return;

    const firstQuestionId = String(quiz.data.questions[0]?.id ?? "");
    activeQuestionRef.current = firstQuestionId || null;
    const observer =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            entries => {
              const visible = entries
                .filter(entry => entry.isIntersecting)
                .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
              const questionId =
                visible[0]?.target.getAttribute("data-question-id");
              if (questionId) activeQuestionRef.current = questionId;
            },
            { threshold: [0.25, 0.5, 0.75] }
          );

    if (observer) {
      Object.entries(questionCardRefs.current).forEach(([questionId, card]) => {
        if (!card) return;
        card.setAttribute("data-question-id", questionId);
        observer.observe(card);
      });
    }

    const timingInterval = window.setInterval(() => {
      const questionId = activeQuestionRef.current;
      if (!questionId) return;
      setQuestionTimings(current => {
        const next = {
          ...current,
          [questionId]: (current[questionId] ?? 0) + 1,
        };
        questionTimingsRef.current = next;
        return next;
      });
    }, 1000);

    const cleanupQuestionTiming = () => {
      observer?.disconnect();
      window.clearInterval(timingInterval);
    };
    questionTimingCleanupRef.current = cleanupQuestionTiming;

    const now = Date.now();
    const deadline = getQuizDeadline(
      now,
      total,
      window.sessionStorage.getItem(timerStorageKey)
    );

    window.sessionStorage.setItem(timerStorageKey, String(deadline));
    setTimerExpired(false);

    const cleanupTimer = startQuizTimer({
      deadlineMs: deadline,
      onTick: setSecondsRemaining,
      onExpire: () => {
        setIsStopDialogOpen(false);
        setTimerExpired(true);
        submitQuiz(answersRef.current);
      },
    });
    timerCleanupRef.current = cleanupTimer;

    return () => {
      cleanupQuestionTiming();
      if (questionTimingCleanupRef.current === cleanupQuestionTiming) {
        questionTimingCleanupRef.current = null;
      }
      cleanupTimer();
      if (timerCleanupRef.current === cleanupTimer) {
        timerCleanupRef.current = null;
      }
    };
  }, [quiz.data, submitted, submitQuiz, timerStorageKey, total]);

  if (quiz.isLoading)
    return (
      <div className="space-y-6 px-6 py-8 sm:px-10">
        <Skeleton className="h-16 w-80" />
        <Skeleton className="h-72 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    );
  if (!quiz.data)
    return (
      <div className="p-10 text-center text-sm text-muted-foreground">
        We could not find this quiz.
      </div>
    );
  const scorePercent = submitted
    ? Math.round((submitted.score / Math.max(submitted.total, 1)) * 100)
    : 0;
  const destinationLabel =
    {
      "/": "Overview",
      "/materials": "Materials",
      "/assistant": "AI Assistant",
      "/planner": "Study Planner",
      "/analytics": "Progress",
    }[stopDestination] ?? "another workspace";

  return (
    <div className="min-h-screen">
      <PageHeader
        eyebrow={`Practice mode · ${total} questions`}
        title={submitted ? "Review your results." : quiz.data.title}
        description={
          submitted
            ? stoppedEarly
              ? `You stopped after answering ${answered} of ${total} questions. Your score is based on the answers you submitted.`
              : `You scored ${submitted.score} out of ${submitted.total}. Use the explanations to choose your next focus.`
            : (quiz.data.description ??
              "A focused quiz generated from your own study material.")
        }
        action={
          <Button
            variant="outline"
            onClick={() => leaveQuiz("/materials")}
            className="rounded-xl border-border bg-card text-foreground"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to materials
          </Button>
        }
      />
      <div className="mx-auto max-w-4xl space-y-5 px-6 py-8 sm:px-10">
        {submitted ? (
          <Results
            submitted={submitted}
            scorePercent={scorePercent}
            title={quiz.data.title}
            topic={quiz.data.topic}
            questionTimings={Object.fromEntries(
              submitted.results.map((result: any) => [
                String(result.id),
                result.timeSpentSeconds ?? 0,
              ])
            )}
            stoppedEarly={stoppedEarly}
            answeredCount={answered}
            totalQuestions={total}
            shareUrl={shareUrl}
            shareCopied={shareCopied}
            sharePending={shareResult.isPending}
            onShare={async () => {
              const shared = await shareResult.mutateAsync({
                attemptId: submitted.attemptId,
                origin: window.location.origin,
              });
              setShareUrl(shared.url);
              await navigator.clipboard?.writeText(shared.url);
              setShareCopied(true);
              window.setTimeout(() => setShareCopied(false), 1800);
            }}
            onDownload={() =>
              downloadQuizPdf({
                title: quiz.data.title,
                topic: quiz.data.topic,
                score: submitted.score,
                total: submitted.total,
                completedAt: new Date(),
                results: submitted.results,
              })
            }
            onBack={() => leaveQuiz("/materials")}
          />
        ) : (
          <>
            <Card
              className={`rounded-2xl border shadow-[0_12px_35px_rgba(42,54,71,0.05)] ${timerExpired ? "border-[#d99083] bg-[#fff7f5]" : secondsRemaining <= 60 ? "border-[#e0c18f] bg-[#fffaf1]" : "border-[#e3ecea] bg-white"}`}
            >
              <CardContent className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-[#78909c]">
                  <span>
                    {answered} of {total} answered
                  </span>
                  <span>{total}-question quiz</span>
                  <span>
                    {Math.round((answered / Math.max(total, 1)) * 100)}%
                  </span>
                </div>
                <Progress
                  value={(answered / Math.max(total, 1)) * 100}
                  className="mt-3 h-2 bg-[#edf2f1] [&>div]:bg-[#2d8476]"
                />
                <div
                  className={`mt-4 flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 ${timerExpired ? "bg-[#fbe9e6] text-[#a95145]" : secondsRemaining <= 60 ? "bg-[#fff0cf] text-[#8d6632]" : "bg-[#edf7f4] text-[#28776d]"}`}
                  role="timer"
                  aria-live="polite"
                  aria-label={
                    timerExpired
                      ? "Time is up. Your quiz is being submitted."
                      : `${formatQuizTime(secondsRemaining)} remaining`
                  }
                >
                  <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em]">
                    <Clock3 className="h-4 w-4" />
                    {timerExpired ? "Time is up" : "Time remaining"}
                  </span>
                  <span className="font-mono text-lg font-bold tabular-nums">
                    {formatQuizTime(secondsRemaining)}
                  </span>
                </div>
                {timerExpired && (
                  <p
                    className="mt-2 text-xs leading-5 text-[#a95145]"
                    role="status"
                  >
                    Your answers are being submitted automatically. Please keep
                    this page open for your results.
                  </p>
                )}
                {submit.error && (
                  <div
                    className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#fbe9e6] p-3 text-xs text-[#a95145]"
                    role="alert"
                  >
                    <span>
                      We could not submit your quiz. Please try again.
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => submitQuiz()}
                      disabled={submit.isPending}
                      className="rounded-lg border-[#d99083] bg-white text-[#a95145] hover:bg-[#fff7f5]"
                    >
                      Retry submission
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
            {quiz.data.questions.map((question, index) => (
              <Card
                key={question.id}
                ref={element => {
                  questionCardRefs.current[String(question.id)] = element;
                }}
                className="rounded-2xl border-border bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"
              >
                <CardHeader>
                  <div className="flex items-start gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#e0f0ed] text-xs font-bold text-[#28776d]">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#edf7f4] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#28776d]">
                          {question.questionType === "written"
                            ? "Written answer"
                            : question.questionType === "true_false"
                              ? "True or false"
                              : "Multiple choice"}
                        </span>
                        {question.questionType === "written" && (
                          <span className="text-xs text-muted-foreground">
                            Answer in a short sentence.
                          </span>
                        )}
                      </div>
                      <CardTitle className="text-base leading-6 text-foreground">
                        {question.prompt}
                      </CardTitle>
                    </div>
                  </div>
                </CardHeader>
                <CardContent
                  className={
                    question.questionType === "written"
                      ? "space-y-2"
                      : "grid gap-3 sm:grid-cols-2"
                  }
                >
                  {question.questionType === "written" ? (
                    <>
                      <Textarea
                        value={answers[String(question.id)] ?? ""}
                        disabled={timerExpired || isStopping || submit.isPending}
                        onChange={event => {
                          const value = event.target.value;
                          setAnswers(current => {
                            const next = { ...current };
                            if (value.trim()) next[String(question.id)] = value;
                            else delete next[String(question.id)];
                            return next;
                          });
                        }}
                        placeholder="Write your answer using the study material..."
                        aria-label={`Written answer for question ${index + 1}`}
                        className="min-h-28 resize-y rounded-xl border-[#d6e6e3] bg-[#fbfdfc] px-4 py-3 text-sm leading-6 text-foreground placeholder:text-[#9aaead] focus-visible:border-[#79b7ad] focus-visible:ring-[#79b7ad]/30"
                      />
                      <p className="text-xs leading-5 text-muted-foreground">
                        Your answer is checked against key ideas from the uploaded
                        material.
                      </p>
                    </>
                  ) : (
                    question.options.map(option => (
                    <button
                      key={option}
                      disabled={timerExpired || isStopping || submit.isPending}
                      onClick={() =>
                        setAnswers(current => ({
                          ...current,
                          [String(question.id)]: option,
                        }))
                      }
                      className={`rounded-xl border p-4 text-left text-sm transition ${answers[String(question.id)] === option ? "border-[#79b7ad] bg-[#eaf6f2] font-semibold text-[#245e56]" : "border-[#e3ecea] text-muted-foreground hover:border-[#b9d8d2] hover:bg-accent"}`}
                    >
                      <span className="flex items-center justify-between gap-3">
                        {option}
                        {answers[String(question.id)] === option && (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2d8476]" />
                        )}
                      </span>
                    </button>
                    ))
                  )}
                </CardContent>
              </Card>
            ))}
            <div className="flex justify-end">
              <SoftButton
                onClick={() => submitQuiz()}
                disabled={
                  (!timerExpired && answered < total) || submit.isPending
                }
              >
                {submit.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Trophy className="mr-2 h-4 w-4" />
                )}
                {submit.isPending ? "Scoring..." : "Submit quiz"}
                <ChevronRight className="ml-2 h-4 w-4" />
              </SoftButton>
            </div>
          </>
        )}
      </div>
      <AlertDialog open={isStopDialogOpen} onOpenChange={setIsStopDialogOpen}>
        <AlertDialogContent className="rounded-3xl border-[#dce9e6] bg-[#fbfdfc]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground">
              Stop this quiz?
            </AlertDialogTitle>
            <AlertDialogDescription className="leading-6 text-[#698082]">
              You are trying to open {destinationLabel}. You have answered{" "}
              {answered} of {total} questions. If you stop now, your answers
              will be graded immediately and unanswered questions will be marked
              as not answered.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl border-border bg-card text-foreground">
              Keep taking quiz
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={stopQuiz}
              disabled={isStopping || submit.isPending}
              className="rounded-xl bg-[#a95145] text-white hover:bg-[#8f443a]"
            >
              {isStopping || submit.isPending
                ? "Grading..."
                : "Stop and grade now"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

type TrackedQuestionTime = {
  id: string;
  seconds: number;
};

function Results({
  submitted,
  questionTimings,
  stoppedEarly,
  answeredCount,
  totalQuestions,
  scorePercent,
  title,
  topic,
  shareUrl,
  shareCopied,
  sharePending,
  onShare,
  onDownload,
  onBack,
}: {
  submitted: any;
  questionTimings: Record<string, number>;
  stoppedEarly: boolean;
  answeredCount: number;
  totalQuestions: number;
  scorePercent: number;
  title: string;
  topic?: string | null;
  shareUrl: string;
  shareCopied: boolean;
  sharePending: boolean;
  onShare: () => Promise<void>;
  onDownload: () => void;
  onBack: () => void;
}) {
  const trackedTimes: TrackedQuestionTime[] = submitted.results.map(
    (result: any) => ({
      id: String(result.id),
      seconds:
        questionTimings[String(result.id)] ?? result.timeSpentSeconds ?? 0,
    })
  );
  const totalTimeSpent = trackedTimes.reduce(
    (sum: number, item: { seconds: number }) => sum + item.seconds,
    0
  );
  const longestQuestion = trackedTimes.reduce(
    (
      longest: { id: string; seconds: number },
      item: { id: string; seconds: number }
    ) => (item.seconds > longest.seconds ? item : longest),
    { id: "", seconds: 0 }
  );
  const maxQuestionTime = Math.max(
    ...trackedTimes.map(item => item.seconds),
    1
  );

  return (
    <>
      <Card className="rounded-2xl border-0 bg-[#183b46] text-white shadow-[0_18px_45px_rgba(24,59,70,0.18)]">
        <CardContent className="flex flex-col items-center p-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#c8e7de] text-foreground">
            <Trophy className="h-7 w-7" />
          </div>
          <p className="mt-5 text-5xl font-semibold tracking-tight">
            {scorePercent}%
          </p>
          <p className="mt-2 text-sm text-[#c4d6d9]">
            {submitted.score} correct out of {submitted.total} answered
          </p>
          {stoppedEarly && (
            <p className="mt-2 max-w-md text-xs leading-5 text-[#f0d9c0]">
              Quiz stopped early after {answeredCount} of {totalQuestions}{" "}
              questions. Unanswered questions are included below for review.
            </p>
          )}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button
              onClick={onDownload}
              variant="outline"
              className="rounded-xl border-white/30 bg-white/10 text-white hover:bg-white/20"
            >
              <Download className="mr-2 h-4 w-4" />
              Download PDF
            </Button>
            <Button
              onClick={onShare}
              disabled={sharePending}
              className="rounded-xl bg-white text-foreground hover:bg-[#c8e7de]"
            >
              {sharePending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Share2 className="mr-2 h-4 w-4" />
              )}
              {sharePending
                ? "Creating link..."
                : shareCopied
                  ? "Link copied"
                  : "Share result"}
            </Button>
            <Button
              onClick={onBack}
              variant="ghost"
              className="rounded-xl text-white hover:bg-white/10 hover:text-white"
            >
              Choose another material
            </Button>
          </div>
          {shareUrl && (
            <div className="mt-5 flex w-full items-center gap-2 rounded-xl bg-white/10 p-3 text-left">
              <Copy className="h-4 w-4 shrink-0 text-[#b9e3d8]" />
              <span className="min-w-0 flex-1 truncate text-xs text-[#c4d6d9]">
                {shareUrl}
              </span>
            </div>
          )}
        </CardContent>
      </Card>
      <Card className="rounded-2xl border-[#dce9e6] bg-[#fbfdfc] shadow-[0_12px_35px_rgba(42,54,71,0.05)]">
        <CardHeader className="gap-1">
          <CardTitle className="flex items-center gap-2 text-lg text-foreground">
            <Clock3 className="h-5 w-5 text-[#2d8476]" />
            Time spent by question
          </CardTitle>
          <p className="text-sm leading-6 text-[#71858a]">
            Tracked while each question was the most visible part of your quiz.
            Total tracked time: {formatQuestionTime(totalTimeSpent)}.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {trackedTimes.map((item, index) => (
            <div key={item.id} className="space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-xs font-semibold text-muted-foreground">
                <span>Question {index + 1}</span>
                <span className="font-mono text-[#28776d]">
                  {formatQuestionTime(item.seconds)}
                </span>
              </div>
              <div
                className="h-2 overflow-hidden rounded-full bg-[#eaf2f0]"
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full bg-[#2d8476] transition-[width] duration-300"
                  style={{
                    width: `${(item.seconds / maxQuestionTime) * 100}%`,
                  }}
                />
              </div>
            </div>
          ))}
          {longestQuestion.seconds > 0 && (
            <p className="pt-1 text-xs text-muted-foreground">
              Most time spent: Question{" "}
              {trackedTimes.findIndex(item => item.id === longestQuestion.id) +
                1}{" "}
              ({formatQuestionTime(longestQuestion.seconds)}).
            </p>
          )}
        </CardContent>
      </Card>
      <div className="space-y-4">
        {submitted.results.map((result: any, index: number) => (
          <Card
            key={result.id}
            className="rounded-2xl border-border bg-card shadow-[0_12px_35px_rgba(42,54,71,0.05)]"
          >
            <CardContent className="p-5">
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${result.isCorrect ? "bg-[#e0f0ed] text-[#28776d]" : "bg-[#fbe9e6] text-[#b05c4f]"}`}
                >
                  {result.isCorrect ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <CircleX className="h-4 w-4" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold leading-6 text-[#315962]">
                    <span className="mr-2 text-[#9aaead]">{index + 1}.</span>
                    {result.prompt}
                  </p>
                  <span className="mt-2 inline-flex rounded-full bg-[#edf7f4] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#28776d]">
                    {result.questionType === "written"
                      ? "Written answer"
                      : result.questionType === "true_false"
                        ? "True or false"
                        : "Multiple choice"}
                  </span>
                  <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                    <span>
                      Time spent:{" "}
                      <strong className="font-mono text-[#28776d]">
                        {formatQuestionTime(
                          questionTimings[String(result.id)] ??
                            result.timeSpentSeconds ??
                            0
                        )}
                      </strong>
                    </span>
                    <span>
                      Your answer:{" "}
                      <strong
                        className={
                          result.isCorrect ? "text-[#28776d]" : "text-[#b05c4f]"
                        }
                      >
                        {result.selectedAnswer ?? "Not answered"}
                      </strong>
                    </span>
                    <span>
                      {result.questionType === "written"
                        ? "Model answer: "
                        : "Correct answer: "}
                      <strong className="text-[#28776d]">
                        {result.correctAnswer}
                      </strong>
                    </span>
                  </div>
                  <p className="mt-3 rounded-xl bg-[#fbfdfc] p-3 text-xs leading-5 text-[#6f858d]">
                    {result.explanation}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
