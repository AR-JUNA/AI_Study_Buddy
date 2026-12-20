import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { trpc } from "@/lib/trpc";
import {
  Bell,
  CalendarClock,
  Check,
  Copy,
  Download,
  Share2,
  ClipboardList,
  Loader2,
  Plus,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import {
  CardShell,
  EmptyState,
  PageHeader,
  SoftButton,
  TaskRow,
  OutlineButton,
  formatLongDate,
} from "./shared";
import { createStudyTasksIcs, downloadIcs } from "@/lib/calendar";
import { downloadPlanPdf } from "@/lib/pdf";
import { useAuth } from "@/_core/hooks/useAuth";
import { toast } from "sonner";

export default function Planner() {
  const { user } = useAuth();
  const studyRemindersEnabled = Boolean(user?.studyRemindersEnabled ?? 1);
  const inAppAlertsEnabled = Boolean(user?.inAppAlertsEnabled ?? 1);
  const plans = trpc.plans.list.useQuery();
  const toggleTask = trpc.plans.toggleTask.useMutation({
    onSuccess: () => plans.refetch(),
  });
  const create = trpc.plans.create.useMutation({
    onSuccess: () => {
      void plans.refetch();
    },
  });
  const scheduleReminder = trpc.plans.scheduleReminder.useMutation({
    onSuccess: () => void plans.refetch(),
  });
  const cancelReminder = trpc.plans.cancelReminder.useMutation({
    onSuccess: () => void plans.refetch(),
  });
  const sharePlan = trpc.plans.share.useMutation();
  const [shareUrl, setShareUrl] = useState("");
  const [sharedPlanId, setSharedPlanId] = useState<number | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const exportCalendar = () => {
    const tasks = plans.data?.flatMap(plan => plan.tasks) ?? [];
    if (!tasks.length) return;
    downloadIcs(createStudyTasksIcs(tasks), "ai-study-buddy-study-plan.ics");
  };
  const triggeredReminders = inAppAlertsEnabled
    ? (plans.data
        ?.flatMap(plan => plan.tasks)
        .filter(
          task => task.reminderTriggeredAt && task.status !== "completed"
        ) ?? [])
    : [];
  return (
    <div className="min-h-screen bg-[#f8faf9]">
      <PageHeader
        eyebrow="Study rhythm"
        title="Plan the week you want."
        description="Break ambitious goals into realistic, scheduled tasks and keep progress visible without adding noise."
        action={
          <div className="flex flex-wrap gap-3">
            {!!plans.data?.flatMap(plan => plan.tasks).length && (
              <OutlineButton onClick={exportCalendar}>
                <Download className="mr-2 h-4 w-4" />
                Export calendar
              </OutlineButton>
            )}
            <PlanDialog
              isPending={create.isPending}
              onCreate={input => create.mutate(input)}
            />
          </div>
        }
      />
      {triggeredReminders.length > 0 && (
        <div className="px-6 pt-6 sm:px-10">
          <div
            className="flex items-start gap-3 rounded-2xl border border-[#eadfcf] bg-[#fffaf2] p-4 text-[#795d3c]"
            role="status"
          >
            <Bell className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="text-sm font-semibold">
                A study reminder is ready.
              </p>
              <p className="mt-1 text-xs leading-5">
                {triggeredReminders[0]?.title} is due for a focused review.
              </p>
            </div>
          </div>
        </div>
      )}
      <div className="space-y-5 px-6 py-6 sm:px-10">
        {plans.isLoading ? (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="h-72 animate-pulse rounded-2xl bg-[#eaf1ef]" />
            <div className="h-72 animate-pulse rounded-2xl bg-[#eaf1ef]" />
          </div>
        ) : plans.data?.length ? (
          <div className="grid gap-5 lg:grid-cols-2">
            {plans.data.map(plan => (
              <Card
                key={plan.id}
                className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]"
              >
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[#e0f0ed] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#28776d]">
                        {plan.status}
                      </span>
                      <span className="text-xs text-[#91a19f]">
                        {formatLongDate(plan.startDate)} –{" "}
                        {formatLongDate(plan.endDate)}
                      </span>
                    </div>
                    <CardTitle className="mt-4 text-lg text-[#183b46]">
                      {plan.title}
                    </CardTitle>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <OutlineButton
                        size="sm"
                        onClick={() => downloadPlanPdf(plan)}
                      >
                        <Download className="mr-1.5 h-3.5 w-3.5" /> PDF
                      </OutlineButton>
                      <OutlineButton
                        size="sm"
                        disabled={sharePlan.isPending}
                        onClick={async () => {
                          const shared = await sharePlan.mutateAsync({
                            planId: plan.id,
                            origin: window.location.origin,
                          });
                          setShareUrl(shared.url);
                          setSharedPlanId(plan.id);
                          await navigator.clipboard?.writeText(shared.url);
                          setShareCopied(true);
                          window.setTimeout(() => setShareCopied(false), 1800);
                        }}
                      >
                        {sharePlan.isPending ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Share2 className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        {shareCopied && sharedPlanId === plan.id
                          ? "Link copied"
                          : "Share"}
                      </OutlineButton>
                    </div>
                    {shareUrl && sharedPlanId === plan.id && (
                      <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#f5f8f7] p-2.5">
                        <Copy className="h-3.5 w-3.5 shrink-0 text-[#6e9f96]" />
                        <span className="min-w-0 truncate text-[11px] text-[#829394]">
                          {shareUrl}
                        </span>
                      </div>
                    )}
                    {plan.description && (
                      <p className="mt-2 text-sm leading-6 text-[#829394]">
                        {plan.description}
                      </p>
                    )}
                  </div>
                  <CalendarClock className="h-5 w-5 shrink-0 text-[#6e9f96]" />
                </CardHeader>
                <CardContent>
                  {plan.tasks.length ? (
                    <div className="space-y-1">
                      {plan.tasks.map(task => (
                        <TaskRow
                          key={task.id}
                          task={task}
                          onToggle={status =>
                            toggleTask.mutate({ taskId: task.id, status })
                          }
                          onReminderToggle={() => {
                            if (task.reminderEnabled) {
                              cancelReminder.mutate({ taskId: task.id });
                            } else if (studyRemindersEnabled) {
                              scheduleReminder.mutate({ taskId: task.id });
                            } else {
                              toast.error(
                                "Enable Study reminders in Settings before scheduling alerts."
                              );
                            }
                          }}
                          reminderPending={
                            scheduleReminder.isPending ||
                            cancelReminder.isPending
                          }
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-xl bg-[#fbfdfc] p-4 text-sm text-[#829394]">
                      No tasks added to this plan yet.
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<ClipboardList className="h-5 w-5" />}
            title="Build your first study plan"
            description="Choose a date range and add a few concrete tasks. The point is not to fill every hour—it's to make the next step clear."
            action={
              <PlanDialog
                isPending={create.isPending}
                onCreate={input => create.mutate(input)}
              />
            }
          />
        )}
      </div>
    </div>
  );
}

type TaskDraft = {
  title: string;
  description: string;
  dueAt: string;
  estimatedMinutes: string;
};

function PlanDialog({
  onCreate,
  isPending,
}: {
  onCreate: (input: {
    title: string;
    description?: string;
    startDate: Date;
    endDate: Date;
    tasks: Array<{
      title: string;
      description?: string;
      dueAt: Date;
      estimatedMinutes?: number;
    }>;
  }) => void;
  isPending: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [task, setTask] = useState<TaskDraft>({
    title: "",
    description: "",
    dueAt: "",
    estimatedMinutes: "30",
  });
  const [tasks, setTasks] = useState<TaskDraft[]>([]);
  const [error, setError] = useState("");
  const addTask = () => {
    if (!task.title.trim() || !task.dueAt) {
      setError("Add a task title and due date.");
      return;
    }
    setTasks(current => [...current, task]);
    setTask({ title: "", description: "", dueAt: "", estimatedMinutes: "30" });
    setError("");
  };
  const submit = () => {
    if (!title.trim() || !startDate || !endDate || !tasks.length) {
      setError("Add a plan title, date range, and at least one task.");
      return;
    }
    onCreate({
      title: title.trim(),
      description: description.trim() || undefined,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      tasks: tasks.map(item => ({
        title: item.title,
        description: item.description || undefined,
        dueAt: new Date(item.dueAt),
        estimatedMinutes: Number(item.estimatedMinutes) || 30,
      })),
    });
    setOpen(false);
    setTitle("");
    setDescription("");
    setStartDate("");
    setEndDate("");
    setTasks([]);
    setError("");
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <SoftButton>
          <Plus className="mr-2 h-4 w-4" />
          New study plan
        </SoftButton>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-[#e3ecea] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl text-[#183b46]">
            Create a study plan
          </DialogTitle>
          <DialogDescription className="text-[#829394]">
            Give the plan a clear outcome, then add the small tasks that make it
            real.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-5 pt-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-[#78909c]">
                Plan title
              </label>
              <Input
                value={title}
                onChange={event => setTitle(event.target.value)}
                placeholder="e.g. Midterm preparation"
                className="h-11 rounded-xl border-[#d8e5e2]"
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-[#78909c]">
                Starts
              </label>
              <Input
                type="datetime-local"
                value={startDate}
                onChange={event => setStartDate(event.target.value)}
                className="h-11 rounded-xl border-[#d8e5e2]"
              />
            </div>
            <div>
              <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-[#78909c]">
                Ends
              </label>
              <Input
                type="datetime-local"
                value={endDate}
                onChange={event => setEndDate(event.target.value)}
                className="h-11 rounded-xl border-[#d8e5e2]"
              />
            </div>
          </div>
          <Textarea
            value={description}
            onChange={event => setDescription(event.target.value)}
            placeholder="What does success look like for this plan?"
            className="min-h-20 rounded-xl border-[#d8e5e2]"
          />
          <div className="rounded-2xl border border-[#e1ebe9] bg-[#fbfdfc] p-4">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-[#315962]">Tasks</p>
                <p className="mt-1 text-xs text-[#91a19f]">
                  {tasks.length} scheduled
                </p>
              </div>
              <Sparkles className="h-4 w-4 text-[#6e9f96]" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                value={task.title}
                onChange={event =>
                  setTask(current => ({
                    ...current,
                    title: event.target.value,
                  }))
                }
                placeholder="Task title"
                className="rounded-xl border-[#d8e5e2] sm:col-span-2"
              />
              <Input
                value={task.description}
                onChange={event =>
                  setTask(current => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder="Optional note"
                className="rounded-xl border-[#d8e5e2] sm:col-span-2"
              />
              <Input
                type="datetime-local"
                value={task.dueAt}
                onChange={event =>
                  setTask(current => ({
                    ...current,
                    dueAt: event.target.value,
                  }))
                }
                className="rounded-xl border-[#d8e5e2]"
              />
              <Input
                type="number"
                min={5}
                max={480}
                value={task.estimatedMinutes}
                onChange={event =>
                  setTask(current => ({
                    ...current,
                    estimatedMinutes: event.target.value,
                  }))
                }
                placeholder="Minutes"
                className="rounded-xl border-[#d8e5e2]"
              />
            </div>
            <Button
              variant="outline"
              onClick={addTask}
              className="mt-3 rounded-xl border-[#cfe0dd] bg-white text-[#315962]"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add task
            </Button>
            {tasks.length > 0 && (
              <div className="mt-4 space-y-2">
                {tasks.map((item, index) => (
                  <div
                    key={`${item.title}-${index}`}
                    className="flex items-center gap-3 rounded-xl bg-white p-3"
                  >
                    <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#e0f0ed] text-[#28776d]">
                      <Check className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#315962]">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs text-[#91a19f]">
                        {new Date(item.dueAt).toLocaleString()} ·{" "}
                        {item.estimatedMinutes} min
                      </p>
                    </div>
                    <button
                      className="text-xs font-semibold text-[#b05c4f]"
                      onClick={() =>
                        setTasks(current =>
                          current.filter((_, taskIndex) => taskIndex !== index)
                        )
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          {error && <p className="text-sm text-[#b05c4f]">{error}</p>}
          <SoftButton
            className="h-11 w-full"
            onClick={submit}
            disabled={isPending}
          >
            {isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <CalendarClock className="mr-2 h-4 w-4" />
            )}
            {isPending ? "Creating plan..." : "Create study plan"}
          </SoftButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
