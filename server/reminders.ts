import type { Request, Response } from "express";
import { parse as parseCookie } from "cookie";
import { TRPCError } from "@trpc/server";
import { COOKIE_NAME } from "@shared/const";
import { and, eq } from "drizzle-orm";
import { createHeartbeatJob, deleteHeartbeatJob } from "./_core/heartbeat";
import { sdk } from "./_core/sdk";
import { getDb, getUserById } from "./db";
import { assertOwnership } from "./study";
import { studyTasks } from "../drizzle/schema";

function requireDb() {
  return getDb().then(db => {
    if (!db)
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Database is unavailable.",
      });
    return db;
  });
}

export function buildReminderCron(reminderAt: Date) {
  return `0 ${reminderAt.getUTCMinutes()} ${reminderAt.getUTCHours()} ${reminderAt.getUTCDate()} ${reminderAt.getUTCMonth() + 1} *`;
}

export async function scheduleTaskReminder(
  userId: number,
  taskId: number,
  sessionToken: string
) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(studyTasks)
    .where(eq(studyTasks.id, taskId))
    .limit(1);
  const task = rows[0];
  if (!task)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Study task not found.",
    });
  assertOwnership(
    userId,
    task.userId,
    "You can only schedule reminders for your own tasks."
  );
  const owner = await getUserById(task.userId);
  if (owner && !owner.studyRemindersEnabled) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Study reminders are disabled in Settings.",
    });
  }
  if (task.status === "completed")
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Completed tasks do not need reminders.",
    });
  const dueAt = new Date(task.dueAt);
  if (dueAt.getTime() <= Date.now())
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Only future tasks can receive reminders.",
    });
  if (task.scheduleCronTaskUid)
    await deleteHeartbeatJob(task.scheduleCronTaskUid, sessionToken);
  const reminderAt = new Date(
    Math.max(Date.now() + 60_000, dueAt.getTime() - 10 * 60_000)
  );
  const job = await createHeartbeatJob(
    {
      name: `study-task-reminder-${task.id}`,
      cron: buildReminderCron(reminderAt),
      path: "/api/scheduled/studyTaskReminder",
      payload: { taskId: task.id },
      description: `Reminder for study task: ${task.title}`,
    },
    sessionToken
  );
  await db
    .update(studyTasks)
    .set({
      scheduleCronTaskUid: job.taskUid,
      reminderEnabled: 1,
      reminderTriggeredAt: null,
    })
    .where(eq(studyTasks.id, task.id));
  return {
    taskId: task.id,
    taskUid: job.taskUid,
    nextExecutionAt: job.nextExecutionAt ?? reminderAt.toISOString(),
  };
}

export async function cancelTaskReminder(
  userId: number,
  taskId: number,
  sessionToken: string
) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(studyTasks)
    .where(eq(studyTasks.id, taskId))
    .limit(1);
  const task = rows[0];
  if (!task)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Study task not found.",
    });
  assertOwnership(
    userId,
    task.userId,
    "You can only cancel reminders for your own tasks."
  );
  if (task.scheduleCronTaskUid)
    await deleteHeartbeatJob(task.scheduleCronTaskUid, sessionToken);
  await db
    .update(studyTasks)
    .set({ scheduleCronTaskUid: null, reminderEnabled: 0 })
    .where(eq(studyTasks.id, task.id));
  return { success: true } as const;
}

export async function handleStudyTaskReminder(req: Request, res: Response) {
  try {
    const user = await sdk.authenticateRequest(req);
    if (!user.isCron || !user.taskUid)
      return res.status(403).json({ error: "cron-only" });
    const db = await requireDb();
    const rows = await db
      .select()
      .from(studyTasks)
      .where(eq(studyTasks.scheduleCronTaskUid, user.taskUid))
      .limit(1);
    const task = rows[0];
    if (!task) return res.json({ ok: true, skipped: "orphan" });
    const owner = await getUserById(task.userId);
    if (!owner?.studyRemindersEnabled) {
      return res.json({ ok: true, skipped: "disabled" });
    }
    if (!task.reminderEnabled || task.status === "completed")
      return res.json({ ok: true, skipped: "inactive" });
    const sessionToken =
      parseCookie(req.headers.cookie ?? "")[COOKIE_NAME] ?? "";
    await deleteHeartbeatJob(user.taskUid, sessionToken);
    await db
      .update(studyTasks)
      .set({
        reminderTriggeredAt: new Date(),
        reminderEnabled: 0,
        scheduleCronTaskUid: null,
      })
      .where(
        and(
          eq(studyTasks.id, task.id),
          eq(studyTasks.scheduleCronTaskUid, user.taskUid)
        )
      );
    return res.json({ ok: true, taskId: task.id, reminder: "ready" });
  } catch (error) {
    return res.status(500).json({
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    });
  }
}
