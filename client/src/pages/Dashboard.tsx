import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/lib/trpc";
import {
  BookOpenText,
  CalendarClock,
  CheckCircle2,
  FileText,
  History,
  MessageCircle,
  Sparkles,
  TrendingUp,
  Upload,
} from "lucide-react";
import { useLocation } from "wouter";
import {
  CardShell,
  EmptyState,
  LinkAction,
  PageHeader,
  SoftButton,
  StatCard,
  TaskRow,
  formatShortDate,
} from "./shared";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const overview = trpc.dashboard.overview.useQuery();
  const analytics = trpc.analytics.overview.useQuery();
  const toggleTask = trpc.plans.toggleTask.useMutation({
    onSuccess: () => overview.refetch(),
  });

  if (overview.isLoading) return <DashboardSkeleton />;
  const data = overview.data;
  const materials = data?.materials ?? [];
  const readyMaterials = materials.filter(
    material => material.status === "ready"
  );

  return (
    <div className="min-h-screen bg-[#f8faf9]">
      <PageHeader
        eyebrow="Personal workspace"
        title="A calmer way to study."
        description="Your materials, momentum, and next best actions in one focused view."
        action={
          <SoftButton onClick={() => setLocation("/materials")}>
            <Upload className="mr-2 h-4 w-4" />
            Add material
          </SoftButton>
        }
      />
      <div className="space-y-6 px-6 py-6 sm:px-10">
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Materials ready"
            value={readyMaterials.length}
            detail={`${materials.length} total uploaded`}
            icon={<BookOpenText className="h-4 w-4" />}
            accent="teal"
          />
          <StatCard
            label="Average score"
            value={`${data?.averageScore ?? 0}%`}
            detail={
              data?.quizzesTaken
                ? `${data.quizzesTaken} quizzes completed`
                : "Complete a quiz to start"
            }
            icon={<TrendingUp className="h-4 w-4" />}
            accent="sand"
          />
          <StatCard
            label="Active plans"
            value={data?.activePlans ?? 0}
            detail="Keep your rhythm visible"
            icon={<CalendarClock className="h-4 w-4" />}
            accent="lilac"
          />
          <StatCard
            label="Next focus"
            value={
              data?.upcomingTasks?.length
                ? formatShortDate(data.upcomingTasks[0].dueAt)
                : "Open"
            }
            detail={
              data?.upcomingTasks?.[0]?.title ?? "Create your first study plan"
            }
            icon={<CheckCircle2 className="h-4 w-4" />}
            accent="ink"
          />
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.35fr_0.95fr]">
          <CardShell
            title="Your material library"
            description="The latest resources powering your AI study tools"
            action={
              <LinkAction
                label="View all"
                onClick={() => setLocation("/materials")}
              />
            }
          >
            {materials.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-5 w-5" />}
                title="Your library is ready for its first chapter"
                description="Upload a PDF, DOCX, or text file to generate summaries, flashcards, and quizzes."
                action={
                  <SoftButton
                    size="sm"
                    onClick={() => setLocation("/materials")}
                  >
                    <Upload className="mr-2 h-4 w-4" />
                    Upload material
                  </SoftButton>
                }
              />
            ) : (
              <div className="space-y-2">
                {materials.slice(0, 5).map(material => (
                  <div
                    key={material.id}
                    className="flex items-center gap-4 rounded-xl p-3 transition hover:bg-[#fbfdfc]"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf5f3] text-[#2d8476]">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#284d58]">
                        {material.title}
                      </p>
                      <p className="mt-1 text-xs text-[#8aa09f]">
                        {material.fileName} ·{" "}
                        {formatShortDate(material.createdAt)}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${material.status === "ready" ? "bg-[#e0f0ed] text-[#28776d]" : material.status === "error" ? "bg-[#fbe9e6] text-[#b05c4f]" : "bg-[#f5eadc] text-[#9b7247]"}`}
                    >
                      {material.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardShell>

          <CardShell
            title="Upcoming study plan"
            description="Small, scheduled progress adds up"
            action={
              <LinkAction
                label="Manage"
                onClick={() => setLocation("/planner")}
              />
            }
          >
            {data?.upcomingTasks?.length ? (
              <div className="space-y-1">
                {data.upcomingTasks.map(task => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onToggle={status =>
                      toggleTask.mutate({ taskId: task.id, status })
                    }
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<CalendarClock className="h-5 w-5" />}
                title="No tasks on the horizon"
                description="Create a plan with a few focused tasks to give your week a gentle structure."
                action={
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-xl border-[#cfe0dd] bg-white text-[#315962]"
                    onClick={() => setLocation("/planner")}
                  >
                    Create plan
                  </Button>
                }
              />
            )}
          </CardShell>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <CardShell
            title="Topic snapshot"
            description="Where your recent quiz practice is strongest"
            action={
              <LinkAction
                label="Open analytics"
                onClick={() => setLocation("/analytics")}
              />
            }
          >
            {analytics.data?.topics?.length ? (
              <div className="space-y-4">
                {analytics.data.topics.slice(0, 4).map(topic => (
                  <div key={topic.topic}>
                    <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                      <span className="truncate font-semibold text-[#315962]">
                        {topic.topic}
                      </span>
                      <span className="shrink-0 text-xs font-bold text-[#2d8476]">
                        {topic.averageScore}%
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[#edf3f1]">
                      <div
                        className="h-full rounded-full bg-[#5ba99b]"
                        style={{ width: `${topic.averageScore}%` }}
                      />
                    </div>
                    <p className="mt-1 text-[11px] text-[#91a19f]">
                      {topic.attempts} attempt{topic.attempts === 1 ? "" : "s"}{" "}
                      · best {topic.bestScore}%
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<TrendingUp className="h-5 w-5" />}
                title="Your topic map will appear here"
                description="Complete a quiz to see performance patterns by topic."
              />
            )}
          </CardShell>
          <CardShell
            title="Recent quiz history"
            description="Your latest completed practice"
            action={<History className="h-5 w-5 text-[#9b7247]" />}
          >
            {analytics.data?.quizHistory?.length ? (
              <div className="space-y-2">
                {analytics.data.quizHistory.slice(0, 4).map(attempt => {
                  const score = Math.round(
                    (attempt.score / Math.max(attempt.total, 1)) * 100
                  );
                  return (
                    <div
                      key={attempt.id}
                      className="flex items-center gap-3 rounded-xl bg-[#fbfdfc] p-3"
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${score >= 80 ? "bg-[#e0f0ed] text-[#28776d]" : "bg-[#f5eadc] text-[#9b7247]"}`}
                      >
                        {score}%
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[#315962]">
                          {attempt.title}
                        </p>
                        <p className="mt-1 text-[11px] text-[#91a19f]">
                          {attempt.topic || "General study"} ·{" "}
                          {formatShortDate(attempt.completedAt)}
                        </p>
                      </div>
                      <span className="text-xs text-[#8aa09f]">
                        {attempt.score}/{attempt.total}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={<History className="h-5 w-5" />}
                title="No quiz history yet"
                description="Generate a quiz from your materials to start building a performance history."
              />
            )}
          </CardShell>
        </section>

        <section className="grid gap-4 lg:grid-cols-[1fr_1fr_1fr]">
          <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
            <CardContent className="p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#e0f0ed] text-[#2d8476]">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#183b46]">
                Ask better questions.
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#698082]">
                Keep the conversation grounded in your own uploaded materials so
                explanations stay relevant to the course in front of you.
              </p>
              <Button
                onClick={() => setLocation("/assistant")}
                variant="outline"
                className="mt-4 rounded-lg border-[#cfe0dd] bg-white text-[#315962] hover:bg-[#edf6f3]"
              >
                <MessageCircle className="mr-2 h-4 w-4" />
                Open assistant
              </Button>
            </CardContent>
          </Card>
          <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
            <CardContent className="p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#edf2f4] text-[#416071]">
                <TrendingUp className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#183b46]">
                Notice your pattern.
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#698082]">
                See activity and quiz performance together, then decide where
                your next study session will have the most impact.
              </p>
              <Button
                variant="outline"
                onClick={() => setLocation("/analytics")}
                className="mt-4 rounded-lg border-[#dce8e5] bg-white text-[#315962] hover:bg-[#edf6f3]"
              >
                View progress
              </Button>
            </CardContent>
          </Card>
          <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
            <CardContent className="p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#f5eadc] text-[#9b7247]">
                <CalendarClock className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-[#183b46]">
                Make time visible.
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#806f5d]">
                Turn an intention into a sequence of realistic tasks with clear
                dates, durations, and completion states.
              </p>
              <Button
                variant="outline"
                onClick={() => setLocation("/planner")}
                className="mt-4 rounded-lg border-[#eadfcf] bg-white text-[#795d3c] hover:bg-[#fdf7ed]"
              >
                Open planner
              </Button>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-8 px-6 py-8 sm:px-10">
      <div className="space-y-3">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-4 w-[28rem] max-w-full" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-36 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}
