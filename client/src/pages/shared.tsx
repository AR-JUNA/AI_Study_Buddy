import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ArrowUpRight,
  Bell,
  BellOff,
  CalendarDays,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Sparkles,
} from "lucide-react";

export function formatShortDate(value: string | Date) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function formatLongDate(value: string | Date) {
  return new Date(value).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b border-[#e2ebe8] bg-[#fbfcfc]/80 px-6 pb-6 pt-7 sm:px-10 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#6e9f96]">
          {eyebrow}
        </p>
        <h1 className="text-[28px] font-semibold tracking-[-0.04em] text-[#183b46] sm:text-[34px]">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#71898e]">
          {description}
        </p>
      </div>
      {action}
    </header>
  );
}

export function StatCard({
  label,
  value,
  detail,
  icon,
  accent = "teal",
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: React.ReactNode;
  accent?: "teal" | "sand" | "ink" | "lilac";
}) {
  const accents = {
    teal: "bg-[#e0f0ed] text-[#28776d]",
    sand: "bg-[#f5eadc] text-[#9b7247]",
    ink: "bg-[#e7edf2] text-[#416071]",
    lilac: "bg-[#ece9f5] text-[#766d9c]",
  };
  return (
    <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#7d9093]">
            {label}
          </p>
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${accents[accent]}`}
          >
            {icon}
          </div>
        </div>
        <p className="mt-4 text-[30px] font-semibold tracking-[-0.04em] text-[#183b46]">
          {value}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string;
  title: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#6e9f96]">
            {eyebrow}
          </p>
        )}
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon = <Sparkles className="h-5 w-5" />,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[#cfe0dd] bg-[#fbfdfc] px-6 py-10 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-[#e0f0ed] text-[#2d8476]">
        {icon}
      </div>
      <h3 className="mt-4 text-sm font-semibold text-foreground">{title}</h3>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function TaskStatus({ status }: { status: string }) {
  if (status === "completed")
    return (
      <Badge className="rounded-full border-0 bg-[#e0f0ed] px-2.5 py-1 text-[10px] font-semibold text-[#28776d]">
        <CheckCircle2 className="mr-1 h-3 w-3" />
        Completed
      </Badge>
    );
  if (status === "in_progress")
    return (
      <Badge className="rounded-full border-0 bg-[#f5eadc] px-2.5 py-1 text-[10px] font-semibold text-[#9b7247]">
        <Clock3 className="mr-1 h-3 w-3" />
        In progress
      </Badge>
    );
  return (
    <Badge className="rounded-full border-0 bg-[#edf2f4] px-2.5 py-1 text-[10px] font-semibold text-[#6f858d]">
      <CircleDashed className="mr-1 h-3 w-3" />
      To do
    </Badge>
  );
}

export function TaskRow({
  task,
  onToggle,
  onReminderToggle,
  reminderPending,
}: {
  task: any;
  onToggle?: (status: "todo" | "in_progress" | "completed") => void;
  onReminderToggle?: () => void;
  reminderPending?: boolean;
}) {
  const nextStatus = task.status === "completed" ? "todo" : "completed";
  return (
    <div className="flex items-center gap-4 rounded-xl border border-transparent p-3 transition hover:border-border hover:bg-accent">
      <button
        onClick={() => onToggle?.(nextStatus)}
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${task.status === "completed" ? "border-[#b8dcd4] bg-[#e0f0ed] text-[#2d8476]" : "border-[#cddbd9] bg-white text-transparent hover:border-[#7fbcb1]"}`}
        aria-label={
          task.status === "completed"
            ? "Mark task as incomplete"
            : "Mark task as complete"
        }
      >
        <CheckCircle2 className="h-4 w-4" />
      </button>
      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-sm font-semibold ${task.status === "completed" ? "text-[#9aaead] line-through" : "text-[#284d58]"}`}
        >
          {task.title}
        </p>
        <div className="mt-1 flex items-center gap-2 text-xs text-[#8aa09f]">
          <CalendarDays className="h-3.5 w-3.5" />
          {formatShortDate(task.dueAt)}
          <span>•</span>
          {task.estimatedMinutes} min
        </div>
      </div>
      <TaskStatus status={task.status} />
      {onReminderToggle && task.status !== "completed" && (
        <button
          type="button"
          onClick={onReminderToggle}
          disabled={reminderPending}
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${task.reminderEnabled ? "bg-[#f5eadc] text-[#9b7247]" : "bg-[#f5f8f7] text-[#8aa09f] hover:bg-[#e0f0ed] hover:text-[#28776d]"}`}
          aria-label={
            task.reminderEnabled
              ? "Turn off task reminder"
              : "Set a task reminder"
          }
          title={task.reminderEnabled ? "Reminder scheduled" : "Set reminder"}
        >
          {task.reminderEnabled ? (
            <Bell className="h-4 w-4" />
          ) : (
            <BellOff className="h-4 w-4" />
          )}
        </button>
      )}
    </div>
  );
}

export function SoftButton({
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      {...props}
      className={`rounded-lg bg-[#183b46] text-white shadow-sm shadow-[#183b46]/10 transition hover:bg-[#234e59] ${props.className ?? ""}`}
    >
      {children}
    </Button>
  );
}

export function OutlineButton({
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  return (
    <Button
      {...props}
      variant="outline"
      className={`rounded-lg border-[#dce8e5] bg-white text-[#315962] hover:bg-[#edf6f3] ${props.className ?? ""}`}
    >
      {children}
    </Button>
  );
}

export function CardShell({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <Card className="rounded-xl border-[#e1ebe9] bg-white shadow-[0_6px_18px_rgba(42,54,71,0.035)]">
      <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
        <div>
          <CardTitle className="text-base font-semibold text-foreground">
            {title}
          </CardTitle>
          {description && (
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function LinkAction({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1 text-xs font-semibold text-[#2d8476] transition hover:text-foreground"
    >
      {label}
      <ArrowUpRight className="h-3.5 w-3.5" />
    </button>
  );
}
