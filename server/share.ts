import { randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "./db";
import {
  quizAttempts,
  quizzes,
  shareLinks,
  studyPlans,
  studyTasks,
} from "../drizzle/schema";

function requireDb() {
  return getDb().then(db => {
    if (!db)
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Database is unavailable.",
      });
    return db;
  });
}

function validateOrigin(origin: string) {
  try {
    const url = new URL(origin);
    if (url.protocol !== "http:" && url.protocol !== "https:")
      throw new Error();
    return url.origin;
  } catch {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "A valid share origin is required.",
    });
  }
}

function makeToken() {
  return randomBytes(32).toString("base64url");
}

export async function createQuizAttemptShare(
  userId: number,
  attemptId: number,
  origin: string
) {
  const safeOrigin = validateOrigin(origin);
  const db = await requireDb();
  const rows = await db
    .select({
      attemptId: quizAttempts.id,
      ownerId: quizAttempts.userId,
      quizTitle: quizzes.title,
    })
    .from(quizAttempts)
    .innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
    .where(eq(quizAttempts.id, attemptId))
    .limit(1);
  const attempt = rows[0];
  if (!attempt)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Quiz result not found.",
    });
  if (attempt.ownerId !== userId)
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You can only share your own quiz results.",
    });
  const token = makeToken();
  await db.insert(shareLinks).values({
    token,
    userId,
    resourceType: "quiz_attempt",
    resourceId: attemptId,
  });
  return {
    token,
    url: `${safeOrigin}/share/${token}`,
    title: attempt.quizTitle,
  };
}

export async function createPlanShare(
  userId: number,
  planId: number,
  origin: string
) {
  const safeOrigin = validateOrigin(origin);
  const db = await requireDb();
  const rows = await db
    .select({
      id: studyPlans.id,
      ownerId: studyPlans.userId,
      title: studyPlans.title,
    })
    .from(studyPlans)
    .where(eq(studyPlans.id, planId))
    .limit(1);
  const plan = rows[0];
  if (!plan)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Study plan not found.",
    });
  if (plan.ownerId !== userId)
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You can only share your own study plans.",
    });
  const token = makeToken();
  await db.insert(shareLinks).values({
    token,
    userId,
    resourceType: "study_plan",
    resourceId: planId,
  });
  return {
    token,
    url: `${safeOrigin}/share/${token}`,
    title: plan.title,
  };
}

export async function getSharedResource(token: string) {
  const db = await requireDb();
  const links = await db
    .select()
    .from(shareLinks)
    .where(and(eq(shareLinks.token, token), isNull(shareLinks.revokedAt)))
    .limit(1);
  const link = links[0];
  if (!link)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "This shared link is no longer available.",
    });

  if (link.resourceType === "quiz_attempt") {
    const rows = await db
      .select({
        id: quizAttempts.id,
        score: quizAttempts.score,
        total: quizAttempts.total,
        completedAt: quizAttempts.completedAt,
        title: quizzes.title,
        description: quizzes.description,
        topic: quizzes.topic,
      })
      .from(quizAttempts)
      .innerJoin(quizzes, eq(quizAttempts.quizId, quizzes.id))
      .where(eq(quizAttempts.id, link.resourceId))
      .limit(1);
    const result = rows[0];
    if (!result)
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "The shared quiz result no longer exists.",
      });
    return { type: "quiz" as const, result };
  }

  const plans = await db
    .select()
    .from(studyPlans)
    .where(eq(studyPlans.id, link.resourceId))
    .limit(1);
  const plan = plans[0];
  if (!plan)
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "The shared study plan no longer exists.",
    });
  const tasks = await db
    .select()
    .from(studyTasks)
    .where(eq(studyTasks.planId, plan.id));
  return { type: "plan" as const, plan: { ...plan, tasks } };
}
