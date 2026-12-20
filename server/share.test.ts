import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ getDb: vi.fn() }));

import { getDb } from "./db";
import { clampQuizQuestionCount } from "./study";
import { createPlanShare, createQuizAttemptShare } from "./share";

function makeDb(rows: unknown[]) {
  const insertValues = vi.fn(async () => [{ insertId: 44 }]);
  const insert = vi.fn(() => ({ values: insertValues }));
  const db = {
    select: vi.fn(() => {
      const chain: Record<string, any> = {};
      chain.from = vi.fn(() => chain);
      chain.innerJoin = vi.fn(() => chain);
      chain.where = vi.fn(() => chain);
      chain.limit = vi.fn(async () => rows);
      return chain;
    }),
    insert,
  };
  vi.mocked(getDb).mockResolvedValue(db as never);
  return { db, insert, insertValues };
}

beforeEach(() => vi.mocked(getDb).mockReset());

describe("quiz question sizing", () => {
  it("defaults to 20 and clamps between 10 and 30 questions", () => {
    expect(clampQuizQuestionCount()).toBe(20);
    expect(clampQuizQuestionCount(100)).toBe(30);
    expect(clampQuizQuestionCount(5)).toBe(10);
    expect(clampQuizQuestionCount(25)).toBe(25);
  });
});

describe("share links", () => {
  it("creates an owned quiz-result link using the caller origin", async () => {
    const { insertValues } = makeDb([
      { attemptId: 8, ownerId: 7, quizTitle: "Biology review" },
    ]);
    const result = await createQuizAttemptShare(
      7,
      8,
      "https://study.example.com"
    );
    expect(result.url).toMatch(
      /^https:\/\/study\.example\.com\/share\/[A-Za-z0-9_-]{40,}$/
    );
    expect(result.title).toBe("Biology review");
    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: "quiz_attempt",
        resourceId: 8,
        userId: 7,
      })
    );
  });

  it("rejects non-owner plan sharing and unsafe origins", async () => {
    makeDb([{ id: 5, ownerId: 9, title: "Midterm plan" }]);
    await expect(
      createPlanShare(7, 5, "https://study.example.com")
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    makeDb([{ id: 5, ownerId: 7, title: "Midterm plan" }]);
    await expect(
      createPlanShare(7, 5, "javascript:alert(1)")
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
