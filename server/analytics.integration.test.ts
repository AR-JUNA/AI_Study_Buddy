import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ getDb: vi.fn() }));

import { getDb } from "./db";
import { getAnalytics, getQuizHistory } from "./study";

function queryChain(rows: unknown[]) {
  const chain: Record<string, any> = {};
  chain.from = vi.fn(() => chain);
  chain.innerJoin = vi.fn(() => chain);
  chain.where = vi.fn(() => chain);
  chain.orderBy = vi.fn(async () => rows);
  chain.then = (resolve: (value: unknown[]) => unknown) =>
    Promise.resolve(rows).then(resolve);
  return chain;
}

function mockDb(results: unknown[][]) {
  const db = { select: vi.fn(() => queryChain(results.shift() ?? [])) };
  vi.mocked(getDb).mockResolvedValue(db as never);
  return db;
}

beforeEach(() => vi.mocked(getDb).mockReset());

describe("quiz history retrieval", () => {
  it("returns the user's attempts in database order", async () => {
    const first = {
      id: 2,
      quizId: 2,
      title: "Later quiz",
      topic: "Biology",
      score: 9,
      total: 10,
      completedAt: new Date("2026-08-12T10:00:00Z"),
    };
    const second = {
      id: 1,
      quizId: 1,
      title: "Earlier quiz",
      topic: "History",
      score: 7,
      total: 10,
      completedAt: new Date("2026-08-11T10:00:00Z"),
    };
    mockDb([[first, second]]);
    await expect(getQuizHistory(7)).resolves.toEqual([first, second]);
  });

  it("includes recent quiz history and topic aggregates in analytics", async () => {
    const now = new Date();
    const event = {
      id: 1,
      userId: 7,
      eventType: "quiz_completed",
      createdAt: now,
    };
    const recentAttempt = {
      id: 2,
      userId: 7,
      score: 8,
      total: 10,
      completedAt: now,
    };
    const allAttempt = {
      id: 2,
      userId: 7,
      score: 8,
      total: 10,
      completedAt: now,
    };
    const historyAttempt = {
      id: 2,
      quizId: 5,
      title: "Biology review",
      topic: "Biology",
      score: 8,
      total: 10,
      completedAt: now,
    };
    mockDb([[event], [recentAttempt], [allAttempt], [historyAttempt]]);
    const result = await getAnalytics(7);
    expect(result.quizHistory).toEqual([historyAttempt]);
    expect(result.topics).toEqual([
      { topic: "Biology", attempts: 1, averageScore: 80, bestScore: 80 },
    ]);
    expect(result.totals.quizzes).toBe(1);
  });
});
