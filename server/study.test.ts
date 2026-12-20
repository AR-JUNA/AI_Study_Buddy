import { describe, expect, it } from "vitest";
import {
  assertOwnership,
  buildSummarySourceBatches,
  buildSourceFallbackStudyGuide,
  capQuizQuestionTypes,
  distributeQuizQuestionTypes,
  extractMathematicsSourceExcerpts,
  getQuizBatchQuestionMix,
  getQuizQuestionMix,
  gradeQuizAnswer,
  getMaterialUploadLimit,
  getUnavailableSummaryMessage,
  getUnavailableAssistantMessage,
  isSupportedFile,
  MAX_PDF_UPLOAD_BYTES,
  MAX_STANDARD_UPLOAD_BYTES,
  scoreQuizAnswers,
  splitIntoChunks,
  validQuizQuestions,
} from "./study";

describe("study material ingestion", () => {
  it("accepts supported text, PDF, and DOCX files", () => {
    expect(isSupportedFile("lecture-notes.pdf", "application/pdf")).toBe(true);
    expect(
      isSupportedFile(
        "week-3.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      )
    ).toBe(true);
    expect(isSupportedFile("notes.txt", "text/plain")).toBe(true);
    expect(isSupportedFile("slides.exe", "application/octet-stream")).toBe(
      false
    );
  });

  it("allows larger PDFs while retaining the standard limit for other study files", () => {
    expect(getMaterialUploadLimit("lecture-notes.pdf", "application/pdf")).toBe(
      MAX_PDF_UPLOAD_BYTES
    );
    expect(getMaterialUploadLimit("notes.txt", "text/plain")).toBe(
      MAX_STANDARD_UPLOAD_BYTES
    );
    expect(MAX_PDF_UPLOAD_BYTES).toBe(50 * 1024 * 1024);
  });

  it("splits long material into ordered overlapping chunks", () => {
    const chunks = splitIntoChunks("abcdefghijklmnopqrstuvwxyz", 10, 2);
    expect(chunks).toEqual(["abcdefghij", "ijklmnopqr", "qrstuvwxyz"]);
    expect(chunks[1].slice(0, 2)).toBe(chunks[0].slice(-2));
    expect(chunks[2].slice(0, 2)).toBe(chunks[1].slice(-2));
  });

  it("does not create empty chunks for whitespace-only input", () => {
    expect(splitIntoChunks("   \n\t  ", 10, 2)).toEqual([]);
  });

  it("builds summary batches across the entire document instead of only using its opening excerpt", () => {
    const source = [
      "Opening topic: innovation strategy.",
      "Middle topic: collaboration and project funding.",
      "Closing topic: cybersecurity and remote leadership.",
    ].join(" ".repeat(20));
    const batches = buildSummarySourceBatches(source, 45, 10);

    expect(batches.join(" ")).toContain("Opening topic");
    expect(batches.join(" ")).toContain("Middle topic");
    expect(batches.join(" ")).toMatch(/Closing\s+topic/);
  });

  it("identifies exhausted AI usage for a source-grounded fallback", () => {
    const message = getUnavailableSummaryMessage(
      new Error('LLM invoke failed: 412 Precondition Failed – {"code":9,"message":"usage exhausted"}')
    );
    expect(message).toContain("source-based study guide");
  });

  it("maps denied AI-provider access to a learner-safe Assistant recovery message", () => {
    const message = getUnavailableAssistantMessage(
      new Error('Gemini invoke failed: 403 Forbidden – {"status":"PERMISSION_DENIED"}')
    );
    expect(message).toContain("temporarily unavailable");
    expect(message).toContain("question was saved");
    expect(message).not.toContain("PERMISSION_DENIED");
  });

  it("does not mask unrelated Assistant failures as provider outages", () => {
    expect(getUnavailableAssistantMessage(new Error("Database connection failed"))).toBeNull();
  });

  it("builds a source-only fallback guide that retains highlights from across the material", () => {
    const guide = buildSourceFallbackStudyGuide(
      "Innovation management",
      [
        "Opening topic explains how teams identify promising innovation opportunities.",
        "Middle topic describes how collaboration improves project decisions and funding choices.",
        "Closing topic explains why cybersecurity should be designed into innovation work from the beginning.",
      ].join(" ".repeat(40))
    );
    expect(guide).toContain("source-based study guide");
    expect(guide).toContain("Opening topic explains");
    expect(guide).toContain("Middle topic describes");
    expect(guide).toContain("Closing topic explains");
  });

  it("collects mathematical source excerpts without requiring mathematics in text-only material", () => {
    const excerpts = extractMathematicsSourceExcerpts(
      "The introductory paragraph describes the lesson. The formula F = ma connects force, mass, and acceleration. Solve the equation x^2 = 9 before continuing. The final paragraph reviews the topic."
    );
    expect(excerpts).toEqual(
      expect.arrayContaining([
        expect.stringContaining("F = ma"),
        expect.stringContaining("x^2 = 9"),
      ])
    );
    expect(extractMathematicsSourceExcerpts("This document contains ordinary prose only.")).toEqual([]);
  });

  it("adds a mathematics review section to the source fallback only when source expressions exist", () => {
    const withMath = buildSourceFallbackStudyGuide(
      "Mechanics",
      "Newton's second law is F = ma. The force depends on mass and acceleration."
    );
    const withoutMath = buildSourceFallbackStudyGuide(
      "Reading notes",
      "This document discusses study habits and regular practice."
    );
    expect(withMath).toContain("Mathematical expressions to review");
    expect(withMath).toContain("F = ma");
    expect(withoutMath).not.toContain("Mathematical expressions to review");
  });
});

describe("ownership enforcement", () => {
  it("blocks a user from deleting another student's material", () => {
    expect(() =>
      assertOwnership(7, 11, "You can only delete your own study materials.")
    ).toThrowError("You can only delete your own study materials.");
  });

  it("blocks a user from using another student's chat conversation", () => {
    expect(() =>
      assertOwnership(7, 11, "You can only access your own conversations.")
    ).toThrowError("You can only access your own conversations.");
  });

  it("blocks a user from updating another student's study task", () => {
    expect(() =>
      assertOwnership(7, 11, "You can only update your own study tasks.")
    ).toThrowError("You can only update your own study tasks.");
  });

  it("blocks a user from accessing another student's quiz", () => {
    expect(() =>
      assertOwnership(7, 11, "You can only access your own quizzes.")
    ).toThrowError("You can only access your own quizzes.");
  });
});

describe("quiz response validation", () => {
  it("uses the requested true/false and written quotas for each quiz length", () => {
    expect(getQuizQuestionMix(10)).toEqual({ trueFalse: 1, written: 1 });
    expect(getQuizQuestionMix(15)).toEqual({ trueFalse: 2, written: 2 });
    expect(getQuizQuestionMix(20)).toEqual({ trueFalse: 3, written: 2 });
    expect(getQuizQuestionMix(25)).toEqual({ trueFalse: 4, written: 3 });
    expect(getQuizQuestionMix(30)).toEqual({ trueFalse: 5, written: 3 });
  });

  it("allocates each quiz-length quota across batches without exceeding its target", () => {
    for (const length of [10, 15, 20, 25, 30]) {
      const target = getQuizQuestionMix(length);
      const batchSize = length > 10 ? 10 : length;
      const batchTotal = Math.ceil(length / batchSize);
      let trueFalse = 0;
      let written = 0;

      for (let batchNumber = 1; batchNumber <= batchTotal; batchNumber += 1) {
        const currentBatchCount = Math.min(
          batchSize,
          length - (batchNumber - 1) * batchSize
        );
        const batchMix = getQuizBatchQuestionMix(
          target,
          { multiple_choice: 0, true_false: trueFalse, written },
          currentBatchCount,
          batchTotal - batchNumber + 1
        );
        trueFalse += batchMix.trueFalse;
        written += batchMix.written;
      }

      expect({ trueFalse, written }).toEqual(target);
    }
  });

  it("filters malformed AI items and keeps only answerable questions", () => {
    const valid = Array.from({ length: 20 }, (_, index) => ({
      prompt: `Question ${index + 1}`,
      questionType: "multiple_choice",
      options: ["A", "B", "C"],
      correctAnswer: "A",
      acceptedKeywords: [],
      explanation: "Supported by the source.",
    }));
    const filtered = validQuizQuestions({
      questions: [...valid, { prompt: "missing options" }],
    });
    expect(filtered).toHaveLength(20);
    expect(filtered[19]?.correctAnswer).toBe("A");
  });

  it("keeps grounded true/false and written items with their required shapes", () => {
    const filtered = validQuizQuestions({
      questions: [
        {
          prompt: "The source says plants need light to make food.",
          questionType: "true_false",
          options: ["True", "False"],
          correctAnswer: "True",
          acceptedKeywords: [],
          explanation: "This is directly stated in the source.",
        },
        {
          prompt: "What process do plants use to make food?",
          questionType: "written",
          options: [],
          correctAnswer: "Photosynthesis",
          acceptedKeywords: ["photosynthesis"],
          explanation: "The source names photosynthesis as the process.",
        },
        {
          prompt: "Invalid written question",
          questionType: "written",
          options: ["Should not have options"],
          correctAnswer: "Nope",
          acceptedKeywords: ["nope"],
          explanation: "Invalid shape.",
        },
      ],
    });

    expect(filtered).toHaveLength(2);
    expect(filtered.map(question => question.questionType)).toEqual([
      "true_false",
      "written",
    ]);
  });

  it("caps optional true/false and written questions at their requested limits", () => {
    const questions = [
      ...Array.from({ length: 4 }, () => ({ questionType: "true_false" as const })),
      ...Array.from({ length: 4 }, () => ({ questionType: "written" as const })),
      { questionType: "multiple_choice" as const },
    ];

    expect(capQuizQuestionTypes(questions, 3, 3)).toEqual([
      { questionType: "true_false" },
      { questionType: "true_false" },
      { questionType: "true_false" },
      { questionType: "written" },
      { questionType: "written" },
      { questionType: "written" },
      { questionType: "multiple_choice" },
    ]);
  });

  it("spreads optional question types through the quiz instead of grouping them", () => {
    const questions = [
      ...Array.from({ length: 14 }, (_, index) => ({
        id: `mc-${index + 1}`,
        questionType: "multiple_choice" as const,
      })),
      ...Array.from({ length: 3 }, (_, index) => ({
        id: `tf-${index + 1}`,
        questionType: "true_false" as const,
      })),
      ...Array.from({ length: 3 }, (_, index) => ({
        id: `written-${index + 1}`,
        questionType: "written" as const,
      })),
    ];

    const distributed = distributeQuizQuestionTypes(questions);
    const optionalIndexes = distributed
      .map((question, index) =>
        question.questionType === "multiple_choice" ? -1 : index
      )
      .filter(index => index >= 0);

    expect(distributed).toHaveLength(20);
    expect(distributed.map(question => question.id)).toEqual(
      expect.arrayContaining(questions.map(question => question.id))
    );
    expect(optionalIndexes).toEqual([0, 4, 8, 11, 15, 19]);
    expect(distributed.slice(0, 6).map(question => question.questionType)).toEqual([
      "true_false",
      "multiple_choice",
      "multiple_choice",
      "multiple_choice",
      "written",
      "multiple_choice",
    ]);
  });

  it("returns no questions for an invalid structured response", () => {
    expect(validQuizQuestions({ answer: "not a quiz" })).toEqual([]);
    expect(validQuizQuestions(null)).toEqual([]);
  });
});

describe("quiz scoring", () => {
  const questions = [
    { id: 1, correctAnswer: "A" },
    { id: 2, correctAnswer: "B" },
    { id: 3, correctAnswer: "C" },
  ];

  it("counts correct answers and ignores incorrect answers", () => {
    expect(
      scoreQuizAnswers(questions, { "1": "A", "2": "A", "3": "C" })
    ).toEqual({ score: 2, total: 3 });
  });

  it("treats missing answers as incorrect", () => {
    expect(scoreQuizAnswers(questions, { "1": "A" })).toEqual({
      score: 1,
      total: 3,
    });
  });

  it("grades a written response from grounded model keywords without requiring an exact sentence", () => {
    const writtenQuestion = {
      id: 4,
      questionType: "written" as const,
      correctAnswer: "Photosynthesis",
      acceptedKeywords: JSON.stringify(["photosynthesis", "light energy"]),
    };

    expect(
      gradeQuizAnswer(
        writtenQuestion,
        "Plants use photosynthesis to make their food."
      )
    ).toBe(true);
    expect(gradeQuizAnswer(writtenQuestion, "I am not sure")).toBe(false);
  });
});
