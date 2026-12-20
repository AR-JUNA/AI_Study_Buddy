import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({
  getDb: vi.fn(),
  getUserById: vi.fn(),
}));
vi.mock("./_core/heartbeat", () => ({
  createHeartbeatJob: vi.fn(),
  deleteHeartbeatJob: vi.fn(),
}));

import { getDb, getUserById } from "./db";
import { createHeartbeatJob, deleteHeartbeatJob } from "./_core/heartbeat";
import { cancelTaskReminder, scheduleTaskReminder } from "./reminders";

function makeDb(row: Record<string, unknown>) {
  const set = vi.fn(() => ({ where: vi.fn(async () => undefined) }));
  const db = {
    select: vi.fn(() => {
      const chain: Record<string, any> = {};
      chain.from = vi.fn(() => chain);
      chain.where = vi.fn(() => chain);
      chain.limit = vi.fn(async () => [row]);
      return chain;
    }),
    update: vi.fn(() => ({ set })),
  };
  vi.mocked(getDb).mockResolvedValue(db as never);
  return { db, set };
}

beforeEach(() => {
  vi.mocked(getDb).mockReset();
  vi.mocked(getUserById).mockReset();
  vi.mocked(getUserById).mockResolvedValue({
    studyRemindersEnabled: 1,
  } as never);
  vi.mocked(createHeartbeatJob).mockReset();
  vi.mocked(deleteHeartbeatJob).mockReset();
});

describe("study-task reminder procedures", () => {
  it("rejects scheduling a reminder for a non-owner", async () => {
    const { db } = makeDb({
      id: 4,
      userId: 9,
      status: "todo",
      dueAt: new Date(Date.now() + 3600000),
      title: "Review",
    });
    await expect(scheduleTaskReminder(7, 4, "session")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(db.update).not.toHaveBeenCalled();
    expect(createHeartbeatJob).not.toHaveBeenCalled();
  });

  it("blocks scheduling when the user disabled study reminders", async () => {
    makeDb({
      id: 4,
      userId: 7,
      status: "todo",
      dueAt: new Date(Date.now() + 3600000),
      title: "Review",
    });
    vi.mocked(getUserById).mockResolvedValue({
      studyRemindersEnabled: 0,
    } as never);
    await expect(scheduleTaskReminder(7, 4, "session")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(createHeartbeatJob).not.toHaveBeenCalled();
  });

  it("schedules an owned future task and persists the Heartbeat uid", async () => {
    const { set } = makeDb({
      id: 4,
      userId: 7,
      status: "todo",
      dueAt: new Date(Date.now() + 3600000),
      title: "Review",
    });
    vi.mocked(createHeartbeatJob).mockResolvedValue({
      taskUid: "heartbeat-4",
      nextExecutionAt: "2026-08-12T09:00:00Z",
    });
    const result = await scheduleTaskReminder(7, 4, "session");
    expect(result.taskUid).toBe("heartbeat-4");
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({
        scheduleCronTaskUid: "heartbeat-4",
        reminderEnabled: 1,
      })
    );
  });

  it("rejects cancelling a reminder for a non-owner", async () => {
    const { db } = makeDb({
      id: 4,
      userId: 9,
      scheduleCronTaskUid: "heartbeat-4",
    });
    await expect(cancelTaskReminder(7, 4, "session")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(db.update).not.toHaveBeenCalled();
    expect(deleteHeartbeatJob).not.toHaveBeenCalled();
  });

  it("cancels an owned reminder and clears persisted scheduling state", async () => {
    const { set } = makeDb({
      id: 4,
      userId: 7,
      scheduleCronTaskUid: "heartbeat-4",
    });
    const result = await cancelTaskReminder(7, 4, "session");
    expect(result).toEqual({ success: true });
    expect(deleteHeartbeatJob).toHaveBeenCalledWith("heartbeat-4", "session");
    expect(set).toHaveBeenCalledWith({
      scheduleCronTaskUid: null,
      reminderEnabled: 0,
    });
  });
});
