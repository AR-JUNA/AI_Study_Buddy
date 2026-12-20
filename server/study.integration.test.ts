import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ getDb: vi.fn() }));

import { getDb } from "./db";
import {
  deleteAllConversations,
  deleteConversation,
  deleteMaterial,
  getConversation,
  getQuiz,
  listConversations,
  listFlashcards,
  submitQuiz,
  toggleTask,
} from "./study";

type Row = Record<string, unknown>;

type FakeDb = {
  select: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  insertedValues: Row[];
};

function queryChain(rows: Row[]) {
  const chain: Record<string, any> = {};
  chain.from = vi.fn(() => chain);
  chain.where = vi.fn(() => chain);
  chain.limit = vi.fn(async () => rows);
  chain.orderBy = vi.fn(async () => rows);
  return chain;
}

function mockDb(selectResults: Row[][], insertIds: number[] = []): FakeDb {
  const insertedValues: Row[] = [];
  const db: FakeDb = {
    select: vi.fn(() => queryChain(selectResults.shift() ?? [])),
    insert: vi.fn(() => ({
      values: vi.fn(async (value?: Row) => {
        if (value) insertedValues.push(value);
        return [{ insertId: insertIds.shift() ?? 1 }];
      }),
    })),
    update: vi.fn(() => ({
      set: vi.fn(() => ({ where: vi.fn(async () => undefined) })),
    })),
    delete: vi.fn(() => ({ where: vi.fn(async () => undefined) })),
    insertedValues,
  };
  vi.mocked(getDb).mockResolvedValue(db as never);
  return db;
}

beforeEach(() => {
  vi.mocked(getDb).mockReset();
});

describe("real backend ownership flows", () => {
  it("rejects deleting a material owned by another user", async () => {
    const db = mockDb([[{ id: 9, userId: 11, status: "ready" }]]);
    await expect(deleteMaterial(7, 9)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(db.delete).not.toHaveBeenCalled();
  });

  it("rejects reading a conversation owned by another user", async () => {
    const db = mockDb([[{ id: 4, userId: 11, materialIds: "[9]" }]]);
    await expect(getConversation(7, 4)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("returns only the caller's saved conversations in recency order", async () => {
    mockDb([
      [
        { id: 9, userId: 7, title: "Latest", updatedAt: new Date() },
        { id: 4, userId: 7, title: "Earlier", updatedAt: new Date() },
      ],
    ]);
    await expect(listConversations(7)).resolves.toMatchObject([
      { id: 9, title: "Latest" },
      { id: 4, title: "Earlier" },
    ]);
  });

  it("deletes an owned conversation", async () => {
    const db = mockDb([[{ id: 4, userId: 7, materialIds: "[9]" }]]);
    await expect(deleteConversation(7, 4)).resolves.toEqual({ success: true });
    expect(db.delete).toHaveBeenCalled();
  });

  it("deletes only the caller's full chat history and reports its count", async () => {
    const db = mockDb([[{ id: 4 }, { id: 8 }]]);
    await expect(deleteAllConversations(7)).resolves.toEqual({
      success: true,
      deletedCount: 2,
    });
    expect(db.delete).toHaveBeenCalledTimes(1);
  });

  it("does not issue a delete when the caller has no saved chats", async () => {
    const db = mockDb([[]]);
    await expect(deleteAllConversations(7)).resolves.toEqual({
      success: true,
      deletedCount: 0,
    });
    expect(db.delete).not.toHaveBeenCalled();
  });

  it("rejects deleting a conversation owned by another user", async () => {
    const db = mockDb([[{ id: 4, userId: 11, materialIds: "[9]" }]]);
    await expect(deleteConversation(7, 4)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(db.delete).not.toHaveBeenCalled();
  });

  it("rejects reading flashcards for another user's material", async () => {
    mockDb([[{ id: 9, userId: 11, status: "ready", extractedText: "text" }]]);
    await expect(listFlashcards(7, 9)).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("reports a missing material before attempting its flashcard query", async () => {
    mockDb([[]]);
    await expect(listFlashcards(7, 9)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("rejects toggling a study task owned by another user", async () => {
    const db = mockDb([[{ id: 3, userId: 11, planId: 2 }]]);
    await expect(toggleTask(7, 3, "completed")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    expect(db.update).not.toHaveBeenCalled();
  });
});

describe("real quiz access and submission flows", () => {
  it("rejects reading another user's quiz", async () => {
    mockDb([[{ id: 8, userId: 11, title: "Private quiz" }]]);
    await expect(getQuiz(7, 8)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects submitting another user's quiz", async () => {
    mockDb([[{ id: 8, userId: 11, materialId: 2, title: "Private quiz" }]]);
    await expect(submitQuiz(7, 8, {})).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("returns scored results through the real submission flow", async () => {
    const db = mockDb(
      [
        [{ id: 8, userId: 7, materialId: 2, title: "Practice quiz" }],
        [
          {
            id: 101,
            prompt: "One plus one?",
            options: '["1","2"]',
            correctAnswer: "2",
            explanation: "Basic addition.",
          },
          {
            id: 102,
            prompt: "Capital of France?",
            options: '["Paris","Rome"]',
            correctAnswer: "Paris",
            explanation: "Paris is the capital.",
          },
        ],
      ],
      [55, 56]
    );
    const result = await submitQuiz(
      7,
      8,
      { "101": "2", "102": "Rome" },
      { "101": 12, "102": 47 }
    );
    expect(result).toMatchObject({ attemptId: 55, score: 1, total: 2 });
    expect(result.results).toEqual([
      expect.objectContaining({
        id: 101,
        isCorrect: true,
        selectedAnswer: "2",
        timeSpentSeconds: 12,
      }),
      expect.objectContaining({
        id: 102,
        isCorrect: false,
        selectedAnswer: "Rome",
        correctAnswer: "Paris",
        timeSpentSeconds: 47,
      }),
    ]);
    expect(db.insert).toHaveBeenCalledTimes(2);
    expect(db.insertedValues[0]).toMatchObject({
      answers: JSON.stringify({
        answers: { "101": "2", "102": "Rome" },
        questionTimings: { "101": 12, "102": 47 },
      }),
    });
  });

  it("grades an early-stopped quiz against the full quiz length", async () => {
    const db = mockDb(
      [
        [{ id: 9, userId: 7, materialId: 2, title: "Timed quiz" }],
        [
          {
            id: 201,
            prompt: "One plus one?",
            options: '["1","2"]',
            correctAnswer: "2",
            explanation: "Basic addition.",
          },
          {
            id: 202,
            prompt: "Capital of France?",
            options: '["Paris","Rome"]',
            correctAnswer: "Paris",
            explanation: "Paris is the capital.",
          },
          {
            id: 203,
            prompt: "Water formula?",
            options: '["CO2","H2O"]',
            correctAnswer: "H2O",
            explanation: "Water is H2O.",
          },
        ],
      ],
      [57, 58]
    );

    const result = await submitQuiz(7, 9, { "201": "2" }, { "201": 31 });

    expect(result).toMatchObject({ attemptId: 57, score: 1, total: 3 });
    expect(result.results).toHaveLength(3);
    expect(result.results[0]).toMatchObject({
      selectedAnswer: "2",
      isCorrect: true,
      timeSpentSeconds: 31,
    });
    expect(result.results[1]).toMatchObject({
      selectedAnswer: null,
      isCorrect: false,
    });
    expect(db.insert).toHaveBeenCalledTimes(2);
  });
});
