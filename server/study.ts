import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { PDFParse } from "pdf-parse";
import * as mammoth from "mammoth";
import { invokeLLM } from "./_core/llm";
import { getDb } from "./db";
import { storageGetSignedUrl, storagePut } from "./storage";
import { parseWebSources, searchWeb } from "./webSearch";
import {
  chatConversations,
  chatMessages,
  flashcards,
  materialChunks,
  materialSummaries,
  progressEvents,
  quizAttempts,
  quizQuestions,
  quizzes,
  studyMaterials,
  studyPlans,
  studyTasks,
} from "../drizzle/schema";

export const MAX_STANDARD_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_PDF_UPLOAD_BYTES = 50 * 1024 * 1024;
const MAX_CONTEXT_CHARS = 32_000;
export const SUMMARY_SOURCE_BATCH_CHARS = 18_000;
export const MAX_SUMMARY_SOURCE_BATCHES = 18;
const MAX_PDF_VISUAL_PAGES = 4;
const MAX_VISUAL_IMAGE_DATA_URL_CHARS = 1_500_000;
const MAX_MATHEMATICS_SOURCE_EXCERPTS = 12;
const MAX_CHAT_CONTEXT_CHARS = 12_000;
const MAX_CHAT_HISTORY_MESSAGES = 8;
const MAX_CHAT_HISTORY_MESSAGE_CHARS = 1_500;

export function assertOwnership(
  requestingUserId: number,
  ownerId: number,
  message = "You do not have access to this resource."
) {
  if (requestingUserId !== ownerId)
    throw new TRPCError({ code: "FORBIDDEN", message });
}

export const quizQuestionTypes = [
  "multiple_choice",
  "true_false",
  "written",
] as const;

export type QuizQuestionType = (typeof quizQuestionTypes)[number];

type GradeableQuizQuestion = {
  id: number;
  correctAnswer: string;
  questionType?: QuizQuestionType | string;
  acceptedKeywords?: string | null;
};

function normalizedWords(value: string) {
  return value
    .toLocaleLowerCase()
    .replace(/[^a-z0-9\s]/gi, " ")
    .split(/\s+/)
    .filter(Boolean);
}

export function gradeQuizAnswer(
  question: GradeableQuizQuestion,
  answer: string | undefined
) {
  const submitted = answer?.trim();
  if (!submitted) return false;
  if (question.questionType !== "written") {
    return submitted === question.correctAnswer;
  }

  const accepted = [
    question.correctAnswer,
    ...parseAcceptedKeywords(question.acceptedKeywords),
  ].filter(Boolean);
  const answerWords = normalizedWords(submitted);
  return accepted.some(expected => {
    const expectedWords = normalizedWords(expected);
    return (
      expectedWords.length > 0 &&
      expectedWords.every(word => answerWords.includes(word))
    );
  });
}

export function scoreQuizAnswers(
  questions: GradeableQuizQuestion[],
  answers: Record<string, string>
) {
  const score = questions.reduce(
    (total, question) =>
      total + (gradeQuizAnswer(question, answers[String(question.id)]) ? 1 : 0),
    0
  );
  return { score, total: questions.length };
}

function parseAcceptedKeywords(value: string | null | undefined) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.map(String).map(keyword => keyword.trim()).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

function requireDb() {
  return getDb().then(db => {
    if (!db) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Database is unavailable.",
      });
    }
    return db;
  });
}

function responseText(response: any): string {
  const content = response?.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((part: any) => part?.type === "text")
      .map((part: any) => part.text)
      .join("\n");
  }
  return "";
}

export type SummaryGenerationResult =
  { status: "ready"; content: string; source: "ai" | "gemini" | "fallback" };

export function getUnavailableSummaryMessage(error: unknown) {
  const detail = error instanceof Error ? error.message : String(error ?? "");
  if (/usage exhausted|precondition failed|\"code\"\s*:\s*9|gemini invoke failed/i.test(detail)) {
    return "AI generation is temporarily unavailable. A source-based study guide has been created instead.";
  }
  return null;
}

export function getUnavailableAssistantMessage(error: unknown) {
  const detail = error instanceof Error ? error.message : String(error ?? "");
  if (
    /401|403|permission_denied|denied access|api key|usage exhausted|429|rate limit|precondition failed|gemini invoke failed/i.test(
      detail
    )
  ) {
    return "The AI assistant is temporarily unavailable. Your question was saved; please try again later while provider access is restored.";
  }
  return null;
}

export function toSummaryGenerationError(error: unknown) {
  if (error instanceof TRPCError) return error;
  return new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    message: "We could not generate this summary right now. Please try again.",
  });
}

function parseJsonResponse(response: any) {
  const content = response?.choices?.[0]?.message?.content;
  if (content && typeof content === "object" && !Array.isArray(content)) {
    return content;
  }
  const text = responseText(response).trim();
  try {
    return JSON.parse(text);
  } catch {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)?.[1];
    if (fenced) return JSON.parse(fenced);
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "The AI returned an invalid structured response.",
    });
  }
}

function normalizeMaterialText(text: string, maxChars = MAX_CONTEXT_CHARS) {
  return text.replace(/\s+/g, " ").trim().slice(0, maxChars);
}

export function splitIntoChunks(text: string, chunkSize = 5000, overlap = 350) {
  const normalized = text.replace(/\r/g, "").trim();
  const chunks: string[] = [];
  let start = 0;
  while (start < normalized.length) {
    const end = Math.min(start + chunkSize, normalized.length);
    const chunk = normalized.slice(start, end).trim();
    if (chunk) chunks.push(chunk);
    if (end >= normalized.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks;
}

export function buildSummarySourceBatches(
  text: string,
  batchChars = SUMMARY_SOURCE_BATCH_CHARS,
  maxBatches = MAX_SUMMARY_SOURCE_BATCHES
) {
  const normalized = text.replace(/\r/g, "").trim();
  const batches: string[] = [];
  let start = 0;
  while (start < normalized.length) {
    let end = Math.min(start + batchChars, normalized.length);
    if (end < normalized.length) {
      const sentenceBoundary = normalized.lastIndexOf(". ", end) + 1;
      const wordBoundary = normalized.lastIndexOf(" ", end);
      const naturalBoundary = Math.max(sentenceBoundary, wordBoundary);
      if (naturalBoundary > start + Math.floor(batchChars * 0.6)) {
        end = naturalBoundary;
      }
    }
    const batch = normalized.slice(start, end).trim();
    if (batch) batches.push(batch);
    if (end <= start) break;
    start = end;
  }
  if (batches.length <= maxBatches) return batches;

  // Keep the first and last parts and select evenly through the middle rather
  // than silently dropping everything after an arbitrary leading excerpt.
  return Array.from({ length: maxBatches }, (_, index) => {
    const position = Math.round(
      (index * (batches.length - 1)) / (maxBatches - 1)
    );
    return batches[position] ?? "";
  }).filter(Boolean);
}

function sourceSentences(text: string, count = 3) {
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [];
  return sentences
    .map(sentence => sentence.replace(/\s+/g, " ").trim())
    .filter(sentence => sentence.length >= 36)
    .slice(0, count);
}

export function buildSourceFallbackStudyGuide(title: string, text: string) {
  const batches = buildSummarySourceBatches(text);
  const sections = batches
    .map((batch, index) => {
      const highlights = sourceSentences(batch);
      if (!highlights.length) return "";
      return [
        `### Source section ${index + 1}`,
        ...highlights.map(highlight => `- ${highlight}`),
      ].join("\n");
    })
    .filter(Boolean);

  const mathematics = extractMathematicsSourceExcerpts(text);
  return [
    `# ${title}: source-based study guide`,
    "This guide was assembled directly from your uploaded material while the AI study coach is unavailable. It preserves key source passages so you can keep revising without invented information.",
    "## Key source highlights",
    sections.join("\n\n") || "- No substantial source passages were available.",
    ...(mathematics.length
      ? [
          "## Mathematical expressions to review",
          ...mathematics.map(expression => `- \`${expression}\``),
        ]
      : []),
    "## How to study this guide",
    "- Read one source section at a time and write the main idea in your own words.",
    "- Use the source passages to make flashcards or practice questions when AI generation becomes available again.",
  ].join("\n\n");
}

export function extractMathematicsSourceExcerpts(
  text: string,
  limit = MAX_MATHEMATICS_SOURCE_EXCERPTS
) {
  const candidates = text
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map(candidate => candidate.replace(/\s+/g, " ").trim())
    .filter(candidate => candidate.length >= 6 && candidate.length <= 360)
    .filter(candidate =>
      /[=≈≠≤≥±×÷√∑∫∏^]|\b(equation|formula|theorem|lemma|proof|derivative|integral|matrix|vector|probability|variance|ratio|rate|percentage|calculate|solve)\b/i.test(
        candidate
      )
    );
  return Array.from(new Set(candidates)).slice(0, limit);
}

function selectRepresentativePages(pageNumbers: number[], limit = MAX_PDF_VISUAL_PAGES) {
  if (pageNumbers.length <= limit) return pageNumbers;
  return Array.from({ length: limit }, (_, index) => {
    const position = Math.round((index * (pageNumbers.length - 1)) / (limit - 1));
    return pageNumbers[position] ?? pageNumbers[0];
  }).filter((page, index, pages) => pages.indexOf(page) === index);
}

async function buildPdfVisualSummaryContext(buffer: Buffer, title: string) {
  const parser = new PDFParse({ data: buffer });
  try {
    const detected = await parser.getImage({
      imageThreshold: 180,
      imageBuffer: false,
      imageDataUrl: false,
    });
    const candidatePages = detected.pages
      .filter(page => page.images.length > 0)
      .map(page => page.pageNumber);
    if (!candidatePages.length) return "";

    const notes: string[] = [];
    for (const pageNumber of selectRepresentativePages(candidatePages)) {
      const pageImages = await parser.getImage({
        partial: [pageNumber],
        imageThreshold: 180,
        imageBuffer: false,
        imageDataUrl: true,
      });
      const image = pageImages.pages[0]?.images
        .filter(candidate => Boolean(candidate.dataUrl))
        .sort((left, right) => right.width * right.height - left.width * left.height)[0];
      if (!image?.dataUrl || image.dataUrl.length > MAX_VISUAL_IMAGE_DATA_URL_CHARS) {
        continue;
      }

      try {
        const response = await invokeLLM({
          messages: [
            {
              role: "system",
              content:
                "You are analyzing one visual from an academic PDF. Describe only what is visibly shown and why it matters for studying. Identify the visual type (diagram, chart, table, figure, or illustration), its labels or values when legible, and the relationships or process it communicates. Do not invent unreadable details. Write one compact, factual paragraph.",
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: `Material: ${title}. Embedded visual on PDF page ${pageNumber}.`,
                },
                {
                  type: "image_url",
                  image_url: { url: image.dataUrl, detail: "high" },
                },
              ],
            },
          ],
          maxTokens: 700,
        });
        const note = responseText(response).replace(/\s+/g, " ").trim();
        if (note) notes.push(`- Page ${pageNumber}: ${note}`);
      } catch (error) {
        console.warn(`[Summary] Skipped visual analysis for PDF page ${pageNumber}:`, error);
      }
    }
    return notes.join("\n");
  } catch (error) {
    console.warn("[Summary] PDF contains no accessible visual context:", error);
    return "";
  } finally {
    await parser.destroy();
  }
}

function buildMathematicsSummaryContext(text: string) {
  const excerpts = extractMathematicsSourceExcerpts(text);
  return excerpts.length
    ? excerpts.map(excerpt => `- ${excerpt}`).join("\n")
    : "";
}

async function getMaterialContext(
  db: any,
  userId: number,
  materialIds: number[],
  maxChars = MAX_CONTEXT_CHARS
) {
  const selected = await db
    .select()
    .from(studyMaterials)
    .where(
      and(
        eq(studyMaterials.userId, userId),
        inArray(studyMaterials.id, materialIds)
      )
    );
  const chunks = await db
    .select({
      materialId: materialChunks.materialId,
      chunkIndex: materialChunks.chunkIndex,
      content: materialChunks.content,
    })
    .from(materialChunks)
    .where(
      and(
        eq(materialChunks.userId, userId),
        inArray(materialChunks.materialId, materialIds)
      )
    )
    .orderBy(asc(materialChunks.materialId), asc(materialChunks.chunkIndex));
  let remainingChars = maxChars;
  const sections = materialIds
    .map(materialId => {
      const material = selected.find((item: any) => item.id === materialId);
      if (!material) return "";
      const materialChunksForSource = chunks
        .filter((chunk: any) => chunk.materialId === materialId)
        .map((chunk: any) => chunk.content);
      const header = `## ${material.title}\n`;
      if (remainingChars <= header.length) return "";
      const sourceParts = materialChunksForSource.length
        ? materialChunksForSource
        : [normalizeMaterialText(material.extractedText ?? "", remainingChars)];
      const body: string[] = [];
      let sectionLength = header.length;
      for (const chunk of sourceParts) {
        const available = remainingChars - sectionLength;
        if (available <= 0) break;
        const excerpt = String(chunk).trim().slice(0, available);
        if (!excerpt) continue;
        body.push(excerpt);
        sectionLength += excerpt.length + 1;
      }
      if (!body.length) return "";
      remainingChars -= sectionLength;
      return `${header}${body.join("\n")}`;
    })
    .filter(Boolean);
  return sections.join("\n\n").slice(0, maxChars);
}

export function compactChatHistory(
  messages: Array<{ role: "user" | "assistant"; content: string }>
) {
  return messages.slice(-MAX_CHAT_HISTORY_MESSAGES).map(message => ({
    role: message.role,
    content:
      message.content.length > MAX_CHAT_HISTORY_MESSAGE_CHARS
        ? `…${message.content.slice(-MAX_CHAT_HISTORY_MESSAGE_CHARS)}`
        : message.content,
  }));
}

export function buildChildFriendlyAssistantPrompt(
  materialContext: string,
  onlineContext: string,
  preferences: {
    languagePreference?: "en" | "fr" | "es";
    safeLearningMode?: boolean;
  } = {}
) {
  const languageInstruction =
    preferences.languagePreference === "fr"
      ? "Respond in French unless the learner explicitly requests another language."
      : preferences.languagePreference === "es"
        ? "Respond in Spanish unless the learner explicitly requests another language."
        : "Respond in English unless the learner explicitly requests another language.";
  const safetyInstruction = preferences.safeLearningMode
    ? "Keep the learning space age-appropriate, supportive, and focused on safe academic help. If a request is unsafe or unrelated to learning, gently redirect the learner to a safer study-focused alternative."
    : "Keep the learning space supportive, factual, and focused on academic help.";
  return `You are the AI Study Buddy learning assistant. Explain every idea as if you are teaching a curious learner aged 5 to 10. Use short, friendly sentences and common everyday words. Break ideas into small steps. When you must use a new or hard word, explain it right away in simple words. Use familiar examples from school, home, games, animals, food, or daily life when they help. Be kind and encouraging, but never talk down to the learner. Keep answers accurate, clear, and normally under 250 words unless the user asks for detail.

${languageInstruction} ${safetyInstruction}

Use selected study materials as the primary context. Format clean Markdown with short ## headings only when helpful, blank lines between sections, and bullets only for real lists. Never use a lone dash as a divider. Use online sources only for current or supplemental information, cite web-supported claims with supplied brackets such as [1], and never invent facts, citations, or URLs. When online source context is supplied, explain the answer directly in the chat using the source excerpts; do not reply with only links, tell the learner to click a link for the answer, or place raw URLs in the main explanation. Keep the main answer self-contained, then use the numbered citations to connect claims to the references displayed below the message. If the supplied material and sources do not support an answer, say so clearly.

SELECTED MATERIALS:
${materialContext}

ONLINE SOURCES:
${onlineContext}`;
}

async function getOwnedMaterial(userId: number, materialId: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(studyMaterials)
    .where(eq(studyMaterials.id, materialId))
    .limit(1);
  const material = rows[0];
  if (!material)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Study material not found.",
    });
  assertOwnership(
    userId,
    material.userId,
    "You can only use your own study materials."
  );
  if (material.status !== "ready" || !material.extractedText?.trim()) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message:
        "This material is still being processed or has no readable text.",
    });
  }
  return { db, material };
}

export function isSupportedFile(fileName: string, mimeType: string) {
  const extension = fileName.split(".").pop()?.toLowerCase();
  return (
    [
      "text/plain",
      "text/markdown",
      "text/csv",
      "application/json",
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ].includes(mimeType) ||
    ["txt", "md", "csv", "json", "pdf", "docx"].includes(extension ?? "")
  );
}

export function isPdfFile(fileName: string, mimeType: string) {
  return (
    mimeType === "application/pdf" ||
    fileName.split(".").pop()?.toLowerCase() === "pdf"
  );
}

export function getMaterialUploadLimit(fileName: string, mimeType: string) {
  return isPdfFile(fileName, mimeType)
    ? MAX_PDF_UPLOAD_BYTES
    : MAX_STANDARD_UPLOAD_BYTES;
}

async function extractText(fileName: string, mimeType: string, buffer: Buffer) {
  const extension = fileName.split(".").pop()?.toLowerCase();
  if (
    ["txt", "md", "csv", "json"].includes(extension ?? "") ||
    mimeType.startsWith("text/") ||
    mimeType === "application/json"
  ) {
    return buffer.toString("utf8");
  }
  if (extension === "pdf" || mimeType === "application/pdf") {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return result.text;
    } finally {
      await parser.destroy();
    }
  }
  if (
    extension === "docx" ||
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }
  throw new TRPCError({
    code: "BAD_REQUEST",
    message: "Supported formats are TXT, Markdown, CSV, JSON, PDF, and DOCX.",
  });
}

export async function listMaterials(userId: number) {
  const db = await requireDb();
  return db
    .select({
      id: studyMaterials.id,
      userId: studyMaterials.userId,
      title: studyMaterials.title,
      fileName: studyMaterials.fileName,
      mimeType: studyMaterials.mimeType,
      fileSize: studyMaterials.fileSize,
      storageKey: studyMaterials.storageKey,
      storageUrl: studyMaterials.storageUrl,
      status: studyMaterials.status,
      createdAt: studyMaterials.createdAt,
      updatedAt: studyMaterials.updatedAt,
    })
    .from(studyMaterials)
    .where(eq(studyMaterials.userId, userId))
    .orderBy(desc(studyMaterials.createdAt));
}

export async function uploadMaterial(
  userId: number,
  input: { title?: string; fileName: string; mimeType: string; base64: string }
) {
  if (!isSupportedFile(input.fileName, input.mimeType)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Supported formats are TXT, Markdown, CSV, JSON, PDF, and DOCX.",
    });
  }
  const buffer = Buffer.from(input.base64, "base64");
  const maximumBytes = getMaterialUploadLimit(input.fileName, input.mimeType);
  if (!buffer.length || buffer.length > maximumBytes) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: isPdfFile(input.fileName, input.mimeType)
        ? "Please upload a PDF between 1 byte and 50 MB."
        : "Please upload a file between 1 byte and 8 MB.",
    });
  }
  const db = await requireDb();
  const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "-");
  const uploaded = await storagePut(
    `${userId}/materials/${safeName}`,
    buffer,
    input.mimeType || "application/octet-stream"
  );
  const title = input.title?.trim() || input.fileName.replace(/\.[^.]+$/, "");
  const inserted = await db.insert(studyMaterials).values({
    userId,
    title,
    fileName: input.fileName,
    mimeType: input.mimeType,
    fileSize: buffer.length,
    storageKey: uploaded.key,
    storageUrl: uploaded.url,
    status: "processing",
  });
  const materialId = Number(inserted[0].insertId);
  try {
    const extractedText = normalizeMaterialText(
      await extractText(input.fileName, input.mimeType, buffer)
    );
    if (!extractedText)
      throw new Error("No readable text found in the uploaded file.");
    await db
      .update(studyMaterials)
      .set({ extractedText, status: "ready" })
      .where(eq(studyMaterials.id, materialId));
    const chunks = splitIntoChunks(extractedText);
    await db.insert(materialChunks).values(
      chunks.map((content, chunkIndex) => ({
        userId,
        materialId,
        chunkIndex,
        content,
        tokenEstimate: Math.ceil(content.length / 4),
      }))
    );
  } catch (error) {
    await db
      .update(studyMaterials)
      .set({ status: "error" })
      .where(eq(studyMaterials.id, materialId));
    if (error instanceof TRPCError) throw error;
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "We could not extract readable text from this file.",
    });
  }
  const rows = await db
    .select()
    .from(studyMaterials)
    .where(eq(studyMaterials.id, materialId))
    .limit(1);
  return rows[0];
}

export async function deleteMaterial(userId: number, materialId: number) {
  const db = await requireDb();
  const owned = await db
    .select()
    .from(studyMaterials)
    .where(eq(studyMaterials.id, materialId))
    .limit(1);
  if (!owned[0])
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Study material not found.",
    });
  assertOwnership(
    userId,
    owned[0].userId,
    "You can only delete your own study materials."
  );
  await db.delete(studyMaterials).where(eq(studyMaterials.id, materialId));
  return { success: true } as const;
}

async function getFullMaterialSourceForSummary(material: {
  storageKey: string;
  fileName: string;
  mimeType: string;
  extractedText: string | null;
}) {
  try {
    const url = await storageGetSignedUrl(material.storageKey);
    const response = await fetch(url);
    if (!response.ok) throw new Error("Stored material could not be downloaded");
    const buffer = Buffer.from(await response.arrayBuffer());
    const extracted = await extractText(material.fileName, material.mimeType, buffer);
    if (extracted.trim()) {
      return {
        text: extracted,
        ...(isPdfFile(material.fileName, material.mimeType) ? { pdfBuffer: buffer } : {}),
      };
    }
  } catch (error) {
    console.warn("[Summary] Using indexed material text after full-file extraction failed:", error);
  }
  return { text: material.extractedText ?? "" };
}

export async function generateSummary(
  userId: number,
  materialId: number
): Promise<SummaryGenerationResult> {
  const { db, material } = await getOwnedMaterial(userId, materialId);
  const fullSource = await getFullMaterialSourceForSummary(material);
  const fullText = fullSource.text;
  const sourceBatches = buildSummarySourceBatches(fullText);
  if (!sourceBatches.length) {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "This material has no readable text to summarize.",
    });
  }

  const [visualContext, mathematicsContext] = await Promise.all([
    fullSource.pdfBuffer
      ? buildPdfVisualSummaryContext(fullSource.pdfBuffer, material.title)
      : Promise.resolve(""),
    Promise.resolve(buildMathematicsSummaryContext(fullText)),
  ]);

  try {
    const sectionBriefs: string[] = [];
    for (let index = 0; index < sourceBatches.length; index += 1) {
      const sourceBatch = sourceBatches[index] ?? "";
      const response = await invokeLLM({
        model: "gpt-5-mini",
        messages: [
          {
            role: "system",
            content:
              "You are preparing a high-fidelity section brief for a student. Use only the supplied source. Capture every important topic, argument, definition, process, example, evidence, and conclusion in this part. Keep the original meaning accurate, explain ideas in plain language, and use clear Markdown headings and bullets. Do not add outside facts.",
          },
          {
            role: "user",
            content: `Document: ${material.title}\nPart ${index + 1} of ${sourceBatches.length}\n\nSOURCE PART:\n${sourceBatch}`,
          },
        ],
      });
      const brief = responseText(response).trim();
      if (brief) sectionBriefs.push(`## Source part ${index + 1}\n${brief}`);
    }
    if (!sectionBriefs.length) {
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "The AI did not return a summary.",
      });
    }

    const response = await invokeLLM({
      model: "gpt-5-mini",
      messages: [
        {
          role: "system",
          content:
            `You are an academic study coach creating a complete, understandable study guide from source-part briefs. Use only the supplied briefs and any clearly labeled supplemental source context; do not invent facts or omit a major topic. Write in plain, student-friendly language while preserving the source's important detail. Use this Markdown structure: # Document overview, ## Main ideas and themes, ## Section-by-section guide (cover each substantive source section), ## Key concepts and definitions, ## Important examples, evidence, or case studies, ## Connections and contrasts, and ## Exam-ready review. Use short paragraphs and meaningful bullets. ${visualContext ? "Add ## Visuals and diagrams to explain the supplied image findings and their relevance." : "Do not add a visual section when no image findings are supplied."} ${mathematicsContext ? "Add ## Equations and mathematical relationships. Preserve each expression exactly as supplied, explain its symbols and relationship in words, and include a short worked interpretation only when directly supported by the source." : "Do not add a mathematics section when no mathematical source excerpts are supplied."} Do not mention the briefing process or source-part numbers.`,
        },
        {
          role: "user",
          content: `Material title: ${material.title}\n\nSOURCE-PART BRIEFS:\n${sectionBriefs.join("\n\n")}${visualContext ? `\n\nPDF VISUAL FINDINGS (only include claims supported here):\n${visualContext}` : ""}${mathematicsContext ? `\n\nMATHEMATICAL SOURCE EXCERPTS (preserve notation accurately):\n${mathematicsContext}` : ""}`,
        },
      ],
    });
    const content = responseText(response);
    if (!content)
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "The AI did not return a summary.",
      });
    await db.insert(materialSummaries).values({ userId, materialId, content });
    await db.insert(progressEvents).values({
      userId,
      eventType: "material_viewed",
      materialId,
      metadata: JSON.stringify({ action: "summary_generated" }),
    });
    return { status: "ready", content, source: "gemini" };
  } catch (error) {
    const unavailableMessage = getUnavailableSummaryMessage(error);
    if (unavailableMessage) {
      const content = buildSourceFallbackStudyGuide(material.title, fullText);
      await db.insert(materialSummaries).values({ userId, materialId, content });
      await db.insert(progressEvents).values({
        userId,
        eventType: "material_viewed",
        materialId,
        metadata: JSON.stringify({ action: "summary_fallback_generated" }),
      });
      return { status: "ready", content, source: "fallback" };
    }
    throw toSummaryGenerationError(error);
  }
}

export async function getLatestSummary(userId: number, materialId: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(materialSummaries)
    .where(
      and(
        eq(materialSummaries.userId, userId),
        eq(materialSummaries.materialId, materialId)
      )
    )
    .orderBy(desc(materialSummaries.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function generateFlashcards(
  userId: number,
  materialId: number,
  count = 8
) {
  const { db, material } = await getOwnedMaterial(userId, materialId);
  const response = await invokeLLM({
    messages: [
      {
        role: "system",
        content:
          "You create high-quality study flashcards using only the supplied source. Return concise questions and accurate answers.",
      },
      {
        role: "user",
        content: `Create ${Math.min(Math.max(count, 4), 15)} flashcards from this material. Use the indexed source chunks below.\n\n${await getMaterialContext(db, userId, [material.id])}`,
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "flashcard_set",
        strict: true,
        schema: {
          type: "object",
          properties: {
            cards: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  question: { type: "string" },
                  answer: { type: "string" },
                  difficulty: {
                    type: "string",
                    enum: ["easy", "medium", "hard"],
                  },
                },
                required: ["question", "answer", "difficulty"],
                additionalProperties: false,
              },
            },
          },
          required: ["cards"],
          additionalProperties: false,
        },
      },
    },
  });
  const parsed = parseJsonResponse(response);
  const cards = Array.isArray(parsed.cards) ? parsed.cards.slice(0, 15) : [];
  if (!cards.length)
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "The AI did not return any flashcards.",
    });
  await db.insert(flashcards).values(
    cards.map((card: any) => ({
      userId,
      materialId,
      question: String(card.question),
      answer: String(card.answer),
      difficulty: ["easy", "medium", "hard"].includes(card.difficulty)
        ? card.difficulty
        : "medium",
    }))
  );
  return db
    .select()
    .from(flashcards)
    .where(
      and(eq(flashcards.userId, userId), eq(flashcards.materialId, materialId))
    )
    .orderBy(desc(flashcards.createdAt))
    .limit(cards.length);
}

export async function listFlashcards(userId: number, materialId: number) {
  const { db } = await getOwnedMaterial(userId, materialId);
  return db
    .select()
    .from(flashcards)
    .where(
      and(eq(flashcards.userId, userId), eq(flashcards.materialId, materialId))
    )
    .orderBy(desc(flashcards.createdAt));
}

export function clampQuizQuestionCount(count = 20) {
  return Math.min(Math.max(count, 10), 30);
}

export const quizQuestionMixByLength = {
  10: { trueFalse: 1, written: 1 },
  15: { trueFalse: 2, written: 2 },
  20: { trueFalse: 3, written: 2 },
  25: { trueFalse: 4, written: 3 },
  30: { trueFalse: 5, written: 3 },
} as const;

export function getQuizQuestionMix(count: number) {
  const requested = clampQuizQuestionCount(count);
  if (requested in quizQuestionMixByLength) {
    return quizQuestionMixByLength[
      requested as keyof typeof quizQuestionMixByLength
    ];
  }

  const nearestSupportedLength = (Object.keys(quizQuestionMixByLength)
    .map(Number)
    .reduce((nearest, length) =>
      Math.abs(length - requested) < Math.abs(nearest - requested)
        ? length
        : nearest
    )) as keyof typeof quizQuestionMixByLength;
  return quizQuestionMixByLength[nearestSupportedLength];
}

export function getQuizBatchQuestionMix(
  totalMix: { trueFalse: number; written: number },
  existingMix: { true_false: number; written: number },
  currentBatchCount: number,
  batchesRemaining: number
) {
  const remainingTrueFalse = Math.max(
    0,
    totalMix.trueFalse - existingMix.true_false
  );
  const remainingWritten = Math.max(0, totalMix.written - existingMix.written);
  const trueFalse = Math.min(
    currentBatchCount,
    Math.ceil(remainingTrueFalse / Math.max(batchesRemaining, 1))
  );
  const written = Math.min(
    currentBatchCount - trueFalse,
    Math.ceil(remainingWritten / Math.max(batchesRemaining, 1))
  );
  return { trueFalse, written };
}

const quizBatchSchema = {
  type: "object",
  properties: {
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          prompt: { type: "string" },
          questionType: {
            type: "string",
            enum: ["multiple_choice", "true_false", "written"],
          },
          options: { type: "array", items: { type: "string" } },
          correctAnswer: { type: "string" },
          acceptedKeywords: { type: "array", items: { type: "string" } },
          explanation: { type: "string" },
        },
        required: [
          "prompt",
          "questionType",
          "options",
          "correctAnswer",
          "acceptedKeywords",
          "explanation",
        ],
        additionalProperties: false,
      },
    },
  },
  required: ["questions"],
  additionalProperties: false,
} as const;

export function validQuizQuestions(value: unknown) {
  if (!value || typeof value !== "object") return [];
  const questions = (value as { questions?: unknown }).questions;
  if (!Array.isArray(questions)) return [];
  return questions.flatMap((question: any) => {
    if (!quizQuestionTypes.includes(question?.questionType)) return [];
    const questionType = question.questionType as QuizQuestionType;
    const options = Array.isArray(question?.options)
      ? question.options.map(String).filter(Boolean)
      : [];
    const correctAnswer = String(question?.correctAnswer ?? "");
    const acceptedKeywords = Array.isArray(question?.acceptedKeywords)
      ? question.acceptedKeywords
          .map(String)
          .map((item: string) => item.trim())
          .filter(Boolean)
      : [];
    const validPrompt = String(question?.prompt ?? "").trim().length > 0;
    const validChoice =
      questionType === "multiple_choice" &&
      options.length >= 3 &&
      options.includes(correctAnswer);
    const validTrueFalse =
      questionType === "true_false" &&
      options.length === 2 &&
      options.includes("True") &&
      options.includes("False") &&
      (correctAnswer === "True" || correctAnswer === "False");
    const validWritten =
      questionType === "written" &&
      options.length === 0 &&
      correctAnswer.trim().length > 0 &&
      acceptedKeywords.length > 0;
    if (!validPrompt || !(validChoice || validTrueFalse || validWritten)) {
      return [];
    }
    return [
      {
        prompt: String(question.prompt).trim(),
        questionType,
        options,
        correctAnswer: correctAnswer.trim(),
        acceptedKeywords,
        explanation: String(question.explanation ?? "").trim(),
      },
    ];
  });
}

export function countQuizQuestionTypes(
  questions: Array<{ questionType: QuizQuestionType }>
) {
  return questions.reduce(
    (counts, question) => {
      counts[question.questionType] += 1;
      return counts;
    },
    { multiple_choice: 0, true_false: 0, written: 0 } as Record<
      QuizQuestionType,
      number
    >
  );
}

export function capQuizQuestionTypes(
  questions: Array<{ questionType: QuizQuestionType }>,
  maxTrueFalse: number,
  maxWritten: number
) {
  const counts = { true_false: 0, written: 0 };
  return questions.filter(question => {
    if (question.questionType === "true_false") {
      if (counts.true_false >= maxTrueFalse) return false;
      counts.true_false += 1;
    }
    if (question.questionType === "written") {
      if (counts.written >= maxWritten) return false;
      counts.written += 1;
    }
    return true;
  });
}

export function distributeQuizQuestionTypes<
  T extends { questionType: QuizQuestionType },
>(questions: T[]) {
  const multipleChoice = questions.filter(
    question => question.questionType === "multiple_choice"
  );
  const trueFalse = questions.filter(
    question => question.questionType === "true_false"
  );
  const written = questions.filter(
    question => question.questionType === "written"
  );
  const optionalQuestions: T[] = [];

  while (trueFalse.length || written.length) {
    const trueFalseQuestion = trueFalse.shift();
    if (trueFalseQuestion) optionalQuestions.push(trueFalseQuestion);
    const writtenQuestion = written.shift();
    if (writtenQuestion) optionalQuestions.push(writtenQuestion);
  }

  if (!optionalQuestions.length) return questions;

  const optionalPositions = new Map<number, T>();
  optionalQuestions.forEach((question, index) => {
    const position =
      optionalQuestions.length === 1
        ? Math.floor(questions.length / 2)
        : Math.round(
            (index * (questions.length - 1)) / (optionalQuestions.length - 1)
          );
    optionalPositions.set(position, question);
  });

  const distributed: T[] = [];
  for (let index = 0; index < questions.length; index += 1) {
    const optionalQuestion = optionalPositions.get(index);
    if (optionalQuestion) {
      distributed.push(optionalQuestion);
      continue;
    }
    const multipleChoiceQuestion = multipleChoice.shift();
    if (multipleChoiceQuestion) distributed.push(multipleChoiceQuestion);
  }
  return distributed;
}

async function generateQuizBatch(
  source: string,
  materialTitle: string,
  count: number,
  batchNumber: number,
  batchTotal: number,
  maxTrueFalse: number,
  maxWritten: number
) {
  const messages = [
    {
      role: "system" as const,
      content:
        "You create rigorous mixed-format quizzes using only the supplied source material. Every correct answer and written-answer keyword must be directly supported by the source. Do not use outside facts. Return only valid JSON matching the requested schema.",
    },
    {
      role: "user" as const,
      content: `Create exactly ${count} grounded quiz questions from the indexed source for ${materialTitle}. This is batch ${batchNumber} of ${batchTotal}; avoid repeating concepts from other batches.

Aim for exactly ${maxTrueFalse} true_false questions and exactly ${maxWritten} written questions in this batch. Only use true_false when the source makes a clear statement that can be judged true or false. Only use written when the source gives a clear, short answer that can be checked using 1 to 4 acceptedKeywords. If the source does not support either type safely, use multiple_choice instead rather than inventing a question.

For multiple_choice: use 3 or 4 options and make correctAnswer exactly match one option. For true_false: options must be exactly ["True", "False"] and correctAnswer must be one of them. For written: options must be [], correctAnswer must be a short model answer, and acceptedKeywords must contain 1 to 4 key words or short phrases drawn from the source. Every question needs a short explanation.

SOURCE:\n${source}`,
    },
  ];
  const structuredRequest = {
    messages,
    maxTokens: 5000,
    response_format: {
      type: "json_schema" as const,
      json_schema: {
        name: "quiz_batch",
        strict: true,
        schema: quizBatchSchema,
      },
    },
  };
  const response = await invokeLLM(structuredRequest);
  let parsed: any;
  try {
    parsed = parseJsonResponse(response);
  } catch {
    const fallback = await invokeLLM({
      messages: [
        ...messages,
        {
          role: "user" as const,
          content:
            "Return JSON only. Do not include Markdown fences or commentary.",
        },
      ],
      maxTokens: 5000,
      response_format: structuredRequest.response_format,
    });
    parsed = parseJsonResponse(fallback);
  }
  const questions = capQuizQuestionTypes(
    validQuizQuestions(parsed),
    maxTrueFalse,
    maxWritten
  ).slice(0, count);
  if (questions.length < count) {
    const repaired = await invokeLLM({
      messages: [
        ...messages,
        {
          role: "user" as const,
          content: `Your previous response did not contain ${count} valid questions. Return exactly ${count} complete, source-grounded questions now. Every question must include prompt, questionType, options, correctAnswer, acceptedKeywords, and explanation. Return only JSON matching the supplied schema.`,
        },
      ],
      maxTokens: 5000,
      response_format: structuredRequest.response_format,
    });
    const repairedQuestions = capQuizQuestionTypes(
      validQuizQuestions(parseJsonResponse(repaired)),
      maxTrueFalse,
      maxWritten
    ).slice(0, count);
    if (repairedQuestions.length >= count) return repairedQuestions;
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "We could not create a complete grounded quiz from this material yet. Please try again.",
    });
  }
  return questions;
}

export async function generateQuiz(
  userId: number,
  materialId: number,
  count = 20
) {
  const { db, material } = await getOwnedMaterial(userId, materialId);
  const requested = clampQuizQuestionCount(count);
  const requestedMix = getQuizQuestionMix(requested);
  const source = await getMaterialContext(db, userId, [material.id]);
  const batchSize = requested > 10 ? 10 : requested;
  const batchTotal = Math.ceil(requested / batchSize);
  const questions: any[] = [];
  for (let batchNumber = 1; batchNumber <= batchTotal; batchNumber += 1) {
    const remaining = requested - questions.length;
    const currentCount = Math.min(batchSize, remaining);
    const existingCounts = countQuizQuestionTypes(questions);
    const batchMix = getQuizBatchQuestionMix(
      requestedMix,
      existingCounts,
      currentCount,
      batchTotal - batchNumber + 1
    );
    questions.push(
      ...(await generateQuizBatch(
        source,
        material.title,
        currentCount,
        batchNumber,
        batchTotal,
        batchMix.trueFalse,
        batchMix.written
      ))
    );
  }
  const distributedQuestions = distributeQuizQuestionTypes(questions);
  const quizInsert = await db.insert(quizzes).values({
    userId,
    materialId,
    title: `${material.title} practice quiz`,
    description: `A ${requested}-question practice quiz grounded in your uploaded material.`,
    topic: material.title,
    questionCount: distributedQuestions.length,
  });
  const quizId = Number(quizInsert[0].insertId);
  await db.insert(quizQuestions).values(
    distributedQuestions.map((question: any, index: number) => ({
      quizId,
      prompt: String(question.prompt),
      questionType: question.questionType,
      options: JSON.stringify(
        Array.isArray(question.options) ? question.options.slice(0, 5) : []
      ),
      correctAnswer: String(question.correctAnswer),
      acceptedKeywords: JSON.stringify(question.acceptedKeywords ?? []),
      explanation: String(question.explanation || ""),
      orderIndex: index,
    }))
  );
  return getQuiz(userId, quizId);
}

export async function listQuizzes(userId: number) {
  const db = await requireDb();
  return db
    .select({
      id: quizzes.id,
      materialId: quizzes.materialId,
      title: quizzes.title,
      description: quizzes.description,
      topic: quizzes.topic,
      questionCount: quizzes.questionCount,
      createdAt: quizzes.createdAt,
    })
    .from(quizzes)
    .where(eq(quizzes.userId, userId))
    .orderBy(desc(quizzes.createdAt));
}

export async function getQuiz(userId: number, quizId: number) {
  const db = await requireDb();
  const quizRows = await db
    .select()
    .from(quizzes)
    .where(eq(quizzes.id, quizId))
    .limit(1);
  if (!quizRows[0])
    throw new TRPCError({ code: "NOT_FOUND", message: "Quiz not found." });
  assertOwnership(
    userId,
    quizRows[0].userId,
    "You can only access your own quizzes."
  );
  const questionRows = await db
    .select({
      id: quizQuestions.id,
      prompt: quizQuestions.prompt,
      questionType: quizQuestions.questionType,
      options: quizQuestions.options,
      explanation: quizQuestions.explanation,
      orderIndex: quizQuestions.orderIndex,
    })
    .from(quizQuestions)
    .where(eq(quizQuestions.quizId, quizId))
    .orderBy(asc(quizQuestions.orderIndex));
  return {
    ...quizRows[0],
    questions: questionRows.map(question => ({
      ...question,
      options: JSON.parse(question.options) as string[],
    })),
  };
}

export async function submitQuiz(
  userId: number,
  quizId: number,
  answers: Record<string, string>,
  questionTimings: Record<string, number> = {}
) {
  const db = await requireDb();
  const quizRows = await db
    .select()
    .from(quizzes)
    .where(eq(quizzes.id, quizId))
    .limit(1);
  if (!quizRows[0])
    throw new TRPCError({ code: "NOT_FOUND", message: "Quiz not found." });
  assertOwnership(
    userId,
    quizRows[0].userId,
    "You can only submit your own quizzes."
  );
  const questions = await db
    .select()
    .from(quizQuestions)
    .where(eq(quizQuestions.quizId, quizId))
    .orderBy(asc(quizQuestions.orderIndex));
  const answeredQuestions = questions.filter(
    question => Boolean(answers[String(question.id)]?.trim())
  );
  const { score, total } = scoreQuizAnswers(questions, answers);
  const completedAt = new Date();
  const attempt = await db.insert(quizAttempts).values({
    userId,
    quizId,
    score,
    total,
    answers: JSON.stringify({ answers, questionTimings }),
    completedAt,
  });
  await db.insert(progressEvents).values({
    userId,
    eventType: "quiz_completed",
    materialId: quizRows[0].materialId,
    score,
    metadata: JSON.stringify({
      quizId,
      total: questions.length,
      answered: answeredQuestions.length,
    }),
  });
  const results = questions.map(question => ({
    id: question.id,
    prompt: question.prompt,
    questionType: question.questionType,
    selectedAnswer: answers[String(question.id)] ?? null,
    correctAnswer: question.correctAnswer,
    explanation: question.explanation,
    isCorrect: gradeQuizAnswer(question, answers[String(question.id)]),
    timeSpentSeconds: questionTimings[String(question.id)] ?? 0,
  }));
  return {
    attemptId: Number(attempt[0].insertId),
    score,
    total,
    completedAt,
    results,
  };
}

export async function getConversation(userId: number, conversationId: number) {
  const db = await requireDb();
  const conversationRows = await db
    .select()
    .from(chatConversations)
    .where(eq(chatConversations.id, conversationId))
    .limit(1);
  if (!conversationRows[0])
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Conversation not found.",
    });
  assertOwnership(
    userId,
    conversationRows[0].userId,
    "You can only access your own conversations."
  );
  const messages = await db
    .select()
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.conversationId, conversationId),
        eq(chatMessages.userId, userId)
      )
    )
    .orderBy(asc(chatMessages.createdAt));
  return {
    ...conversationRows[0],
    materialIds: JSON.parse(conversationRows[0].materialIds) as number[],
    messages: messages.map(message => ({
      ...message,
      sources: parseWebSources(message.sources),
    })),
  };
}

export async function listConversations(userId: number) {
  const db = await requireDb();
  const conversations = await db
    .select()
    .from(chatConversations)
    .where(eq(chatConversations.userId, userId))
    .orderBy(desc(chatConversations.updatedAt));
  return conversations.slice(0, 30);
}

export async function deleteConversation(userId: number, conversationId: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(chatConversations)
    .where(eq(chatConversations.id, conversationId))
    .limit(1);
  const conversation = rows[0];
  if (!conversation) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Conversation not found.",
    });
  }
  assertOwnership(
    userId,
    conversation.userId,
    "You can only delete your own conversations."
  );
  await db
    .delete(chatConversations)
    .where(eq(chatConversations.id, conversationId));
  return { success: true } as const;
}

export async function deleteAllConversations(userId: number) {
  const db = await requireDb();
  const existing = await db
    .select({ id: chatConversations.id })
    .from(chatConversations)
    .where(eq(chatConversations.userId, userId))
    .orderBy(asc(chatConversations.id));
  if (!existing.length) return { success: true, deletedCount: 0 } as const;
  await db
    .delete(chatConversations)
    .where(eq(chatConversations.userId, userId));
  return { success: true, deletedCount: existing.length } as const;
}

export async function exportUserData(userId: number) {
  const db = await requireDb();
  const [
    materials,
    chunks,
    summaries,
    cards,
    userQuizzes,
    attempts,
    plans,
    progress,
    conversations,
    messages,
  ] = await Promise.all([
    db.select().from(studyMaterials).where(eq(studyMaterials.userId, userId)),
    db.select().from(materialChunks).where(eq(materialChunks.userId, userId)),
    db.select().from(materialSummaries).where(eq(materialSummaries.userId, userId)),
    db.select().from(flashcards).where(eq(flashcards.userId, userId)),
    db.select().from(quizzes).where(eq(quizzes.userId, userId)),
    db.select().from(quizAttempts).where(eq(quizAttempts.userId, userId)),
    db.select().from(studyPlans).where(eq(studyPlans.userId, userId)),
    db.select().from(progressEvents).where(eq(progressEvents.userId, userId)),
    db.select().from(chatConversations).where(eq(chatConversations.userId, userId)),
    db.select().from(chatMessages).where(eq(chatMessages.userId, userId)),
  ]);
  const quizIds = userQuizzes.map(quiz => quiz.id);
  const planIds = plans.map(plan => plan.id);
  const [questions, tasks] = await Promise.all([
    quizIds.length
      ? db.select().from(quizQuestions).where(inArray(quizQuestions.quizId, quizIds))
      : Promise.resolve([]),
    planIds.length
      ? db.select().from(studyTasks).where(inArray(studyTasks.planId, planIds))
      : Promise.resolve([]),
  ]);
  return {
    materials,
    materialChunks: chunks,
    materialSummaries: summaries,
    flashcards: cards,
    quizzes: userQuizzes,
    quizQuestions: questions,
    quizAttempts: attempts,
    studyPlans: plans,
    studyTasks: tasks,
    progressEvents: progress,
    chatConversations: conversations,
    chatMessages: messages,
  };
}

export async function chat(
  userId: number,
  input: {
    conversationId?: number;
    materialIds: number[];
    message: string;
    webSearch?: boolean;
    languagePreference?: "en" | "fr" | "es";
    safeLearningMode?: boolean;
  }
) {
  const db = await requireDb();
  const ids = Array.from(new Set(input.materialIds)).slice(0, 5);
  if (!ids.length && !input.webSearch)
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Select a study material or enable online search before asking a question.",
    });
  if (ids.length) {
    const ownedMaterials = await db
      .select()
      .from(studyMaterials)
      .where(
        and(eq(studyMaterials.userId, userId), inArray(studyMaterials.id, ids))
      );
    if (ownedMaterials.length !== ids.length)
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "You can only chat with your own study materials.",
      });
  }

  let conversationId = input.conversationId;
  if (conversationId) {
    const existing = await db
      .select()
      .from(chatConversations)
      .where(eq(chatConversations.id, conversationId))
      .limit(1);
    if (!existing[0])
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Conversation not found.",
      });
    assertOwnership(
      userId,
      existing[0].userId,
      "You can only send messages to your own conversations."
    );
  } else {
    const created = await db.insert(chatConversations).values({
      userId,
      title: input.message.slice(0, 80),
      materialIds: JSON.stringify(ids),
    });
    conversationId = Number(created[0].insertId);
  }

  await db
    .insert(chatMessages)
    .values({ conversationId, userId, role: "user", content: input.message });
  const history = await db
    .select()
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.conversationId, conversationId),
        eq(chatMessages.userId, userId)
      )
    )
    .orderBy(asc(chatMessages.createdAt));
  const materialContext = ids.length
    ? await getMaterialContext(db, userId, ids, MAX_CHAT_CONTEXT_CHARS)
    : "No study materials were selected for this question.";
  const webSources = input.webSearch ? await searchWeb(input.message) : [];
  const onlineContext = webSources.length
    ? webSources
        .map(
          (source, index) =>
            `[${index + 1}] ${source.title}\nURL: ${source.url}\nExcerpt: ${source.snippet}`
        )
        .join("\n\n")
    : "No online sources were retrieved.";
  let answer: string;
  try {
    const response = await invokeLLM({
      model: "gpt-5-mini",
      messages: [
        {
          role: "system",
          content: buildChildFriendlyAssistantPrompt(
            materialContext,
            onlineContext,
            {
              languagePreference: input.languagePreference,
              safeLearningMode: input.safeLearningMode,
            }
          ),
        },
        ...compactChatHistory(
          history.map(message => ({
            role: message.role as "user" | "assistant",
            content: message.content,
          }))
        ),
      ],
      maxTokens: 700,
    });
    answer =
      responseText(response) ||
      "I could not generate a response from the selected materials.";
  } catch (error) {
    const recoveryMessage = getUnavailableAssistantMessage(error);
    if (!recoveryMessage) throw error;
    console.warn("[Assistant] AI provider unavailable; saved recovery response.");
    answer = recoveryMessage;
  }
  await db
    .insert(chatMessages)
    .values({
      conversationId,
      userId,
      role: "assistant",
      content: answer,
      sources: webSources.length ? JSON.stringify(webSources) : null,
    });
  await db
    .update(chatConversations)
    .set({ updatedAt: new Date() })
    .where(eq(chatConversations.id, conversationId));
  await db.insert(progressEvents).values({
    userId,
    eventType: "chat_question",
    metadata: JSON.stringify({
      conversationId,
      materialIds: ids,
      webSearch: Boolean(input.webSearch),
    }),
  });
  return { conversationId, answer, sources: webSources };
}

export async function listPlans(userId: number) {
  const db = await requireDb();
  const plans = await db
    .select()
    .from(studyPlans)
    .where(eq(studyPlans.userId, userId))
    .orderBy(desc(studyPlans.startDate));
  const tasks = plans.length
    ? await db
        .select()
        .from(studyTasks)
        .where(
          and(
            eq(studyTasks.userId, userId),
            inArray(
              studyTasks.planId,
              plans.map(plan => plan.id)
            )
          )
        )
        .orderBy(asc(studyTasks.dueAt))
    : [];
  return plans.map(plan => ({
    ...plan,
    tasks: tasks.filter(task => task.planId === plan.id),
  }));
}

export async function createPlan(
  userId: number,
  input: {
    title: string;
    description?: string;
    startDate: Date;
    endDate: Date;
    tasks: Array<{
      title: string;
      description?: string;
      dueAt: Date;
      estimatedMinutes?: number;
    }>;
  }
) {
  const db = await requireDb();
  const plan = await db.insert(studyPlans).values({
    userId,
    title: input.title,
    description: input.description,
    startDate: input.startDate,
    endDate: input.endDate,
  });
  const planId = Number(plan[0].insertId);
  if (input.tasks.length) {
    await db.insert(studyTasks).values(
      input.tasks.map(task => ({
        userId,
        planId,
        title: task.title,
        description: task.description,
        dueAt: task.dueAt,
        estimatedMinutes: task.estimatedMinutes ?? 30,
      }))
    );
  }
  return listPlans(userId);
}

export async function toggleTask(
  userId: number,
  taskId: number,
  status: "todo" | "in_progress" | "completed"
) {
  const db = await requireDb();
  const owned = await db
    .select()
    .from(studyTasks)
    .where(eq(studyTasks.id, taskId))
    .limit(1);
  if (!owned[0])
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Study task not found.",
    });
  assertOwnership(
    userId,
    owned[0].userId,
    "You can only update your own study tasks."
  );
  await db
    .update(studyTasks)
    .set({ status, completedAt: status === "completed" ? new Date() : null })
    .where(eq(studyTasks.id, taskId));
  if (status === "completed")
    await db.insert(progressEvents).values({
      userId,
      eventType: "study_task_completed",
      metadata: JSON.stringify({ taskId, planId: owned[0].planId }),
    });
  return { success: true } as const;
}

export async function getOverview(userId: number) {
  const db = await requireDb();
  const materials = await listMaterials(userId);
  const plans = await listPlans(userId);
  const attempts = await db
    .select()
    .from(quizAttempts)
    .where(eq(quizAttempts.userId, userId))
    .orderBy(desc(quizAttempts.completedAt));
  const upcomingTasks = plans
    .flatMap(plan => plan.tasks)
    .filter(task => task.status !== "completed")
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .slice(0, 5);
  const avgScore = attempts.length
    ? Math.round(
        attempts.reduce(
          (sum, attempt) =>
            sum + (attempt.score / Math.max(attempt.total, 1)) * 100,
          0
        ) / attempts.length
      )
    : 0;
  return {
    materials,
    upcomingTasks,
    activePlans: plans.filter(plan => plan.status === "active").length,
    averageScore: avgScore,
    quizzesTaken: attempts.length,
  };
}

export function aggregateTopicPerformance(
  attempts: Array<{ topic?: string | null; score: number; total: number }>
) {
  const topicMap = new Map<
    string,
    { topic: string; attempts: number; averageScore: number; bestScore: number }
  >();
  for (const attempt of attempts) {
    const topic = attempt.topic || "General study";
    const current = topicMap.get(topic) ?? {
      topic,
      attempts: 0,
      averageScore: 0,
      bestScore: 0,
    };
    const score = Math.round(
      (attempt.score / Math.max(attempt.total, 1)) * 100
    );
    current.averageScore = Math.round(
      (current.averageScore * current.attempts + score) / (current.attempts + 1)
    );
    current.attempts += 1;
    current.bestScore = Math.max(current.bestScore, score);
    topicMap.set(topic, current);
  }
  return Array.from(topicMap.values()).sort(
    (a, b) => b.attempts - a.attempts || b.averageScore - a.averageScore
  );
}

export async function getQuizHistory(userId: number) {
  const db = await requireDb();
  return db
    .select({
      id: quizAttempts.id,
      quizId: quizAttempts.quizId,
      title: quizzes.title,
      topic: quizzes.topic,
      score: quizAttempts.score,
      total: quizAttempts.total,
      completedAt: quizAttempts.completedAt,
    })
    .from(quizAttempts)
    .innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
    .where(eq(quizAttempts.userId, userId))
    .orderBy(desc(quizAttempts.completedAt));
}

export async function getAnalytics(userId: number) {
  const db = await requireDb();
  const since = new Date();
  since.setDate(since.getDate() - 6);
  since.setHours(0, 0, 0, 0);
  const events = await db
    .select()
    .from(progressEvents)
    .where(
      and(
        eq(progressEvents.userId, userId),
        gte(progressEvents.createdAt, since)
      )
    )
    .orderBy(asc(progressEvents.createdAt));
  const attempts = await db
    .select()
    .from(quizAttempts)
    .where(
      and(eq(quizAttempts.userId, userId), gte(quizAttempts.completedAt, since))
    )
    .orderBy(asc(quizAttempts.completedAt));
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(since);
    date.setDate(since.getDate() + index);
    const key = date.toISOString().slice(0, 10);
    const dayEvents = events.filter(
      event => new Date(event.createdAt).toISOString().slice(0, 10) === key
    );
    const dayAttempts = attempts.filter(
      attempt =>
        new Date(attempt.completedAt).toISOString().slice(0, 10) === key
    );
    const score = dayAttempts.length
      ? Math.round(
          dayAttempts.reduce(
            (sum, attempt) =>
              sum + (attempt.score / Math.max(attempt.total, 1)) * 100,
            0
          ) / dayAttempts.length
        )
      : 0;
    return {
      label: date.toLocaleDateString("en-US", { weekday: "short" }),
      events: dayEvents.length,
      quizzes: dayAttempts.length,
      score,
    };
  });
  const allAttempts = await db
    .select()
    .from(quizAttempts)
    .where(eq(quizAttempts.userId, userId));
  const quizHistory = await getQuizHistory(userId);
  return {
    days,
    quizHistory: quizHistory.slice(0, 20),
    topics: aggregateTopicPerformance(quizHistory),
    totals: {
      events: events.length,
      quizzes: allAttempts.length,
      averageScore: allAttempts.length
        ? Math.round(
            allAttempts.reduce(
              (sum, attempt) =>
                sum + (attempt.score / Math.max(attempt.total, 1)) * 100,
              0
            ) / allAttempts.length
          )
        : 0,
    },
  };
}
