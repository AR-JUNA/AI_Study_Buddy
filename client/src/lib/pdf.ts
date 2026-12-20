import { jsPDF } from "jspdf";

type QuizPdfInput = {
  title: string;
  topic?: string | null;
  score: number;
  total: number;
  completedAt?: string | Date | null;
  results?: Array<{
    prompt: string;
    questionType?: "multiple_choice" | "true_false" | "written" | null;
    selectedAnswer?: string | null;
    correctAnswer: string;
    isCorrect: boolean;
    explanation?: string | null;
    timeSpentSeconds?: number | null;
  }>;
};

type PlanPdfInput = {
  title: string;
  description?: string | null;
  startDate: string | Date;
  endDate: string | Date;
  tasks: Array<{
    title: string;
    description?: string | null;
    dueAt: string | Date;
    estimatedMinutes?: number | null;
    status?: string;
  }>;
};

function addWrapped(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  width: number,
  lineHeight = 5
) {
  const lines = doc.splitTextToSize(text, width) as string[];
  doc.text(lines, x, y);
  return y + lines.length * lineHeight;
}

function ensureSpace(doc: jsPDF, y: number, needed = 18) {
  if (y + needed > 280) {
    doc.addPage();
    return 18;
  }
  return y;
}

export function buildQuizPdf(input: QuizPdfInput) {
  const doc = new jsPDF();
  const scorePercent = Math.round(
    (input.score / Math.max(input.total, 1)) * 100
  );
  let y = 20;
  doc.setTextColor(24, 59, 70);
  doc.setFontSize(20);
  doc.text(input.title, 18, y);
  y += 9;
  doc.setFontSize(11);
  doc.setTextColor(79, 105, 111);
  doc.text(`${scorePercent}% · ${input.score}/${input.total} correct`, 18, y);
  y += 6;
  if (input.topic) {
    doc.text(`Topic: ${input.topic}`, 18, y);
    y += 6;
  }
  if (input.completedAt) {
    doc.text(
      `Completed: ${new Date(input.completedAt).toLocaleString()}`,
      18,
      y
    );
    y += 10;
  }
  doc.setDrawColor(207, 224, 221);
  doc.line(18, y, 192, y);
  y += 10;
  doc.setFontSize(12);
  doc.setTextColor(24, 59, 70);
  doc.text("Answer review", 18, y);
  y += 8;
  doc.setFontSize(10);
  input.results?.forEach((result, index) => {
    y = ensureSpace(doc, y, 30);
    doc.setTextColor(
      result.isCorrect ? 45 : 176,
      result.isCorrect ? 132 : 92,
      result.isCorrect ? 118 : 79
    );
    doc.text(`${index + 1}. ${result.isCorrect ? "Correct" : "Review"}`, 18, y);
    y += 5;
    doc.setTextColor(42, 67, 75);
    y = addWrapped(doc, result.prompt, 18, y, 174, 4.5) + 2;
    const questionTypeLabel =
      result.questionType === "written"
        ? "Written answer"
        : result.questionType === "true_false"
          ? "True or false"
          : "Multiple choice";
    doc.setTextColor(92, 117, 122);
    y = addWrapped(doc, `Question type: ${questionTypeLabel}`, 18, y, 174, 4.5) + 1;
    y =
      addWrapped(
        doc,
        `Time spent: ${formatElapsedTime(result.timeSpentSeconds ?? 0)}`,
        18,
        y,
        174,
        4.5
      ) + 1;
    y =
      addWrapped(
        doc,
        `Your answer: ${result.selectedAnswer ?? "Not answered"}`,
        18,
        y,
        174,
        4.5
      ) + 1;
    y =
      addWrapped(
        doc,
        `${result.questionType === "written" ? "Model answer" : "Correct answer"}: ${result.correctAnswer}`,
        18,
        y,
        174,
        4.5
      ) + 1;
    if (result.explanation)
      y = addWrapped(doc, result.explanation, 18, y, 174, 4.5) + 5;
  });
  return doc;
}

function formatElapsedTime(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return remainder ? `${minutes}m ${remainder}s` : `${minutes}m`;
}

export function buildPlanPdf(input: PlanPdfInput) {
  const doc = new jsPDF();
  let y = 20;
  doc.setTextColor(24, 59, 70);
  doc.setFontSize(20);
  doc.text(input.title, 18, y);
  y += 9;
  doc.setFontSize(10);
  doc.setTextColor(79, 105, 111);
  doc.text(
    `${new Date(input.startDate).toLocaleDateString()} – ${new Date(input.endDate).toLocaleDateString()}`,
    18,
    y
  );
  y += 8;
  if (input.description) {
    y = addWrapped(doc, input.description, 18, y, 174, 5) + 6;
  }
  doc.setDrawColor(207, 224, 221);
  doc.line(18, y, 192, y);
  y += 10;
  doc.setFontSize(12);
  doc.setTextColor(24, 59, 70);
  doc.text("Scheduled tasks", 18, y);
  y += 8;
  doc.setFontSize(10);
  input.tasks.forEach((task, index) => {
    y = ensureSpace(doc, y, 24);
    doc.setTextColor(45, 132, 118);
    doc.text(
      `${index + 1}. ${task.status === "completed" ? "Completed" : "Planned"}`,
      18,
      y
    );
    y += 5;
    doc.setTextColor(42, 67, 75);
    y = addWrapped(doc, task.title, 18, y, 174, 4.5) + 1;
    doc.setTextColor(92, 117, 122);
    y =
      addWrapped(
        doc,
        `${new Date(task.dueAt).toLocaleString()} · ${task.estimatedMinutes ?? 30} min`,
        18,
        y,
        174,
        4.5
      ) + 1;
    if (task.description)
      y = addWrapped(doc, task.description, 18, y, 174, 4.5) + 5;
    else y += 5;
  });
  return doc;
}

export function downloadQuizPdf(
  input: QuizPdfInput,
  filename = "quiz-results.pdf"
) {
  buildQuizPdf(input).save(filename);
}

export function downloadPlanPdf(
  input: PlanPdfInput,
  filename = "study-plan.pdf"
) {
  buildPlanPdf(input).save(filename);
}
