import { describe, expect, it } from "vitest";
import {
  formatQuestionTime,
  formatQuizTime,
  getQuizDeadline,
  getQuizDurationSeconds,
  getQuizSecondsRemaining,
  getQuizTimerStorageKey,
  isQuizTimerExpired,
  startQuizTimer,
} from "./quizTimer";

describe("quiz timer helpers", () => {
  it("allocates one minute per question across supported quiz lengths", () => {
    expect(getQuizDurationSeconds(10)).toBe(600);
    expect(getQuizDurationSeconds(20)).toBe(1200);
    expect(getQuizDurationSeconds(30)).toBe(1800);
  });

  it("normalizes invalid or fractional counts safely", () => {
    expect(getQuizDurationSeconds(-3)).toBe(0);
    expect(getQuizDurationSeconds(20.9)).toBe(1200);
    expect(getQuizDurationSeconds(Number.NaN)).toBe(0);
  });

  it("creates a deadline from the quiz length and reuses it after remounts", () => {
    const initialNow = 1_000_000;
    const deadline = getQuizDeadline(initialNow, 20);

    expect(deadline).toBe(initialNow + 1_200_000);
    expect(getQuizDeadline(initialNow + 30_000, 20, String(deadline))).toBe(
      deadline
    );
  });

  it("reports partial remaining time and expiry for automatic submission", () => {
    const deadline = 2_000_000;

    expect(getQuizSecondsRemaining(deadline, deadline - 61_000)).toBe(61);
    expect(getQuizSecondsRemaining(deadline, deadline + 1)).toBe(0);
    expect(isQuizTimerExpired(deadline, deadline - 1)).toBe(false);
    expect(isQuizTimerExpired(deadline, deadline)).toBe(true);
  });

  it("auto-submits the current partial answers exactly once at expiry", () => {
    let now = 1_000;
    let scheduledTick: (() => void) | undefined;
    let cancelCount = 0;
    let submittedAnswers: Record<string, string> | undefined;
    const partialAnswers = { "question-1": "Option A" };

    startQuizTimer({
      deadlineMs: 2_000,
      now: () => now,
      onTick: () => undefined,
      onExpire: () => {
        submittedAnswers = partialAnswers;
      },
      schedule: callback => {
        scheduledTick = callback;
        return 1 as unknown as ReturnType<typeof setInterval>;
      },
      cancel: () => {
        cancelCount += 1;
      },
    });

    expect(submittedAnswers).toBeUndefined();
    now = 2_000;
    scheduledTick?.();
    expect(submittedAnswers).toEqual(partialAnswers);
    expect(cancelCount).toBe(1);

    now = 3_000;
    scheduledTick?.();
    expect(cancelCount).toBe(1);
  });

  it("formats per-question elapsed time for compact result labels", () => {
    expect(formatQuestionTime(0)).toBe("0s");
    expect(formatQuestionTime(59)).toBe("59s");
    expect(formatQuestionTime(60)).toBe("1m");
    expect(formatQuestionTime(91)).toBe("1m 31s");
  });

  it("formats countdown values as a stable mm:ss clock", () => {
    expect(formatQuizTime(1200)).toBe("20:00");
    expect(formatQuizTime(61)).toBe("01:01");
    expect(formatQuizTime(-1)).toBe("00:00");
  });

  it("names timer storage by quiz id", () => {
    expect(getQuizTimerStorageKey(42)).toBe("ai-study-buddy:quiz-deadline:42");
  });
});
