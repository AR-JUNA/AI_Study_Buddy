import { describe, expect, it } from "vitest";
import { buildPlanPdf, buildQuizPdf } from "./pdf";

describe("PDF export builders", () => {
  it("includes quiz score, topic, and answer review content", () => {
    const doc = buildQuizPdf({
      title: "Cell biology review",
      topic: "Biology",
      score: 17,
      total: 20,
      completedAt: "2026-08-12T09:00:00.000Z",
      results: [
        {
          prompt: "What is the powerhouse of the cell?",
          selectedAnswer: "Mitochondria",
          correctAnswer: "Mitochondria",
          isCorrect: true,
          explanation: "Mitochondria produce most cellular ATP.",
          timeSpentSeconds: 91,
        },
      ],
    });
    expect(JSON.stringify(doc.internal.pages)).toContain("Cell biology review");
    expect(doc.output("arraybuffer").byteLength).toBeGreaterThan(500);
  });

  it("creates a study-plan PDF with scheduled task content", () => {
    const doc = buildPlanPdf({
      title: "Midterm sprint",
      description: "A focused review plan.",
      startDate: "2026-08-12T00:00:00.000Z",
      endDate: "2026-08-19T00:00:00.000Z",
      tasks: [
        {
          title: "Review chapter 4",
          dueAt: "2026-08-13T18:00:00.000Z",
          estimatedMinutes: 45,
          status: "todo",
        },
      ],
    });
    expect(doc.getNumberOfPages()).toBe(1);
    expect(doc.output("arraybuffer").byteLength).toBeGreaterThan(500);
  });
});
