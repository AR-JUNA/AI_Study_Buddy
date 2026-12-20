import { describe, expect, it } from "vitest";
import { buildReminderCron } from "./reminders";
import { aggregateTopicPerformance } from "./study";
import { validateVoiceInput } from "./voice";
import { createStudyTasksIcs } from "../client/src/lib/calendar";

describe("voice input validation", () => {
  it("accepts supported audio and rejects unsupported formats", () => {
    expect(
      validateVoiceInput(Buffer.from("audio").toString("base64"), "audio/webm")
    ).toHaveLength(5);
    expect(() => validateVoiceInput("not-audio", "video/mp4")).toThrow(/WebM/);
  });

  it("rejects recordings larger than the transcription limit", () => {
    const large = Buffer.alloc(16 * 1024 * 1024 + 1).toString("base64");
    expect(() => validateVoiceInput(large, "audio/webm")).toThrow(/16 MB/);
  });
});

describe("study calendar export", () => {
  it("creates an iCalendar event with escaped content and duration", () => {
    const ics = createStudyTasksIcs([
      {
        id: 3,
        title: "Review, chapter 1",
        description: "Read; annotate",
        dueAt: "2026-08-12T09:00:00.000Z",
        estimatedMinutes: 45,
      },
    ]);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("SUMMARY:Review\\, chapter 1");
    expect(ics).toContain("DESCRIPTION:Read\\; annotate");
    expect(ics).toContain("DTEND:20260812T094500Z");
    expect(ics).toContain("END:VCALENDAR");
  });
});

describe("topic analytics", () => {
  it("groups attempts by topic and calculates average and best scores", () => {
    expect(
      aggregateTopicPerformance([
        { topic: "Biology", score: 8, total: 10 },
        { topic: "Biology", score: 10, total: 10 },
        { topic: "History", score: 6, total: 10 },
      ])
    ).toEqual([
      { topic: "Biology", attempts: 2, averageScore: 90, bestScore: 100 },
      { topic: "History", attempts: 1, averageScore: 60, bestScore: 60 },
    ]);
  });
});

describe("task reminder scheduling", () => {
  it("uses the six-field UTC Heartbeat cron format", () => {
    expect(buildReminderCron(new Date("2026-08-12T09:30:00.000Z"))).toBe(
      "0 30 9 12 8 *"
    );
  });
});
