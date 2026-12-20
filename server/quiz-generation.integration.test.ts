import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./_core/llm", () => ({ invokeLLM: vi.fn() }));

import { getDb } from "./db";
import { invokeLLM } from "./_core/llm";
import { generateQuiz } from "./study";

type Row = Record<string, unknown>;

function queryChain(rows: Row[]) {
  const chain: Record<string, any> = {};
  chain.from = vi.fn(() => chain);
  chain.where = vi.fn(() => chain);
  chain.limit = vi.fn(async () => rows);
  chain.orderBy = vi.fn(async () => rows);
  chain.then = (resolve: (value: Row[]) => unknown) => resolve(rows);
  return chain;
}

function makeQuestion(index: number) {
  return {
    prompt: `Grounded question ${index}`,
    questionType: "multiple_choice",
    options: ["A", "B", "C"],
    correctAnswer: "A",
    acceptedKeywords: [],
    explanation: "The uploaded source supports option A.",
  };
}

function makeBatch(start: number, count = 10) {
  return JSON.stringify({
    questions: Array.from({ length: count }, (_, index) =>
      makeQuestion(start + index)
    ),
  });
}

function mockDb(questionCount: number) {
  const selectResults: Row[][] = [
    [
      {
        id: 90001,
        userId: 7,
        title: "Interview question bank",
        status: "ready",
        extractedText: "Source text",
      },
    ],
    [
      {
        id: 90001,
        userId: 7,
        title: "Interview question bank",
        extractedText: "Source text",
      },
    ],
    [{ materialId: 90001, chunkIndex: 0, content: "Source text" }],
    [
      {
        id: 501,
        userId: 7,
        materialId: 90001,
        title: "Interview question bank practice quiz",
        questionCount,
      },
    ],
    Array.from({ length: questionCount }, (_, index) => ({
      id: index + 1,
      prompt: `Grounded question ${index + 1}`,
      questionType: "multiple_choice",
      options: JSON.stringify(["A", "B", "C"]),
      explanation: "The uploaded source supports option A.",
      orderIndex: index,
    })),
  ];
  const db = {
    select: vi.fn(() => queryChain(selectResults.shift() ?? [])),
    insert: vi.fn(() => ({ values: vi.fn(async () => [{ insertId: 501 }]) })),
  };
  vi.mocked(getDb).mockResolvedValue(db as never);
  return db;
}

beforeEach(() => {
  vi.mocked(getDb).mockReset();
  vi.mocked(invokeLLM).mockReset();
});

describe("generateQuiz integration", () => {
  it("falls back from invalid structured output and persists twenty batched questions", async () => {
    mockDb(20);
    vi.mocked(invokeLLM)
      .mockResolvedValueOnce({
        choices: [{ message: { content: "not json" } }],
      } as never)
      .mockResolvedValueOnce({
        choices: [{ message: { content: makeBatch(1) } }],
      } as never)
      .mockResolvedValueOnce({
        choices: [{ message: { content: makeBatch(11) } }],
      } as never);

    const result = await generateQuiz(7, 90001, 20);

    expect(result.questionCount).toBe(20);
    expect(result.questions).toHaveLength(20);
    expect(invokeLLM).toHaveBeenCalledTimes(3);
  });

  it("persists exactly ten questions in one generation batch", async () => {
    mockDb(10);
    vi.mocked(invokeLLM).mockResolvedValueOnce({
      choices: [{ message: { content: makeBatch(1, 10) } }],
    } as never);

    const result = await generateQuiz(7, 90001, 10);

    expect(result.questionCount).toBe(10);
    expect(result.questions).toHaveLength(10);
    expect(invokeLLM).toHaveBeenCalledTimes(1);
  });

  it("repairs a parseable Gemini response that has no valid questions", async () => {
    mockDb(10);
    vi.mocked(invokeLLM)
      .mockResolvedValueOnce({
        choices: [{ message: { content: JSON.stringify({ questions: [] }) } }],
      } as never)
      .mockResolvedValueOnce({
        choices: [{ message: { content: makeBatch(1, 10) } }],
      } as never);

    const result = await generateQuiz(7, 90001, 10);

    expect(result.questionCount).toBe(10);
    expect(result.questions).toHaveLength(10);
    expect(invokeLLM).toHaveBeenCalledTimes(2);
  });

  it("persists exactly thirty questions across three generation batches", async () => {
    mockDb(30);
    vi.mocked(invokeLLM)
      .mockResolvedValueOnce({
        choices: [{ message: { content: makeBatch(1, 10) } }],
      } as never)
      .mockResolvedValueOnce({
        choices: [{ message: { content: makeBatch(11, 10) } }],
      } as never)
      .mockResolvedValueOnce({
        choices: [{ message: { content: makeBatch(21, 10) } }],
      } as never);

    const result = await generateQuiz(7, 90001, 30);

    expect(result.questionCount).toBe(30);
    expect(result.questions).toHaveLength(30);
    expect(invokeLLM).toHaveBeenCalledTimes(3);
  });
});
