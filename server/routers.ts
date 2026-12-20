import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { ONE_YEAR_MS } from "@shared/const";
import { parse as parseCookie } from "cookie";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import {
  chat,
  createPlan,
  deleteMaterial,
  generateFlashcards,
  generateQuiz,
  generateSummary,
  getAnalytics,
  getConversation,
  getLatestSummary,
  getOverview,
  getQuiz,
  getQuizHistory,
  deleteAllConversations,
  deleteConversation,
  exportUserData,
  listConversations,
  listFlashcards,
  listMaterials,
  listPlans,
  listQuizzes,
  submitQuiz,
  toggleTask,
  uploadMaterial,
} from "./study";
import { transcribeVoice } from "./voice";
import { cancelTaskReminder, scheduleTaskReminder } from "./reminders";
import { deleteUserAccount, updateUserSettings } from "./db";
import {
  beginEmailChange,
  beginEmailRegistration,
  beginPasswordReset,
  isEmailAuthConfigured,
  signInWithEmail,
  verifyEmailChange,
  verifyEmailRegistration,
  verifyPasswordReset,
} from "./emailAuth";
import { storagePut } from "./storage";
import {
  avatarStorageKey,
  normalizeDisplayName,
  normalizeUsername,
  toNotificationFlags,
  validateAvatarPayload,
} from "./profile";
import {
  createPlanShare,
  createQuizAttemptShare,
  getSharedResource,
} from "./share";

const materialInput = z.object({
  title: z.string().trim().max(255).optional(),
  fileName: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(120),
  base64: z.string().min(1),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    emailAuthStatus: publicProcedure.query(() => ({
      ready: isEmailAuthConfigured(),
    })),
    beginEmailRegistration: publicProcedure
      .input(
        z.object({
          name: z.string().trim().min(2).max(120),
          email: z.string().trim().email().max(320),
          password: z.string().min(8).max(128),
        })
      )
      .mutation(({ input }) => beginEmailRegistration(input)),
    verifyEmailRegistration: publicProcedure
      .input(
        z.object({
          email: z.string().trim().email().max(320),
          otp: z.string().trim().regex(/^\d{6}$/),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const { user, sessionToken } = await verifyEmailRegistration(
          input.email,
          input.otp
        );
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, {
          ...cookieOptions,
          maxAge: ONE_YEAR_MS,
        });
        return user;
      }),
    signInWithEmail: publicProcedure
      .input(
        z.object({
          email: z.string().trim().email().max(320),
          password: z.string().min(8).max(128),
        })
      )
      .mutation(async ({ ctx, input }) => {
        const result = await signInWithEmail(
          input.email,
          input.password
        );
        if (result.status !== "signed_in") return result;
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, result.sessionToken, {
          ...cookieOptions,
          maxAge: ONE_YEAR_MS,
        });
        return { status: result.status, user: result.user };
      }),
    beginPasswordReset: publicProcedure
      .input(z.object({ email: z.string().trim().email().max(320) }))
      .mutation(({ input }) => beginPasswordReset(input.email)),
    verifyPasswordReset: publicProcedure
      .input(
        z.object({
          email: z.string().trim().email().max(320),
          otp: z.string().trim().regex(/^\d{6}$/),
          password: z.string().min(8).max(128),
        })
      )
      .mutation(({ input }) =>
        verifyPasswordReset(input.email, input.otp, input.password)
      ),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
    updateSettings: protectedProcedure
      .input(
        z.object({
          name: z.string().trim().min(1).max(120).optional(),
          avatar: z
            .object({
              base64: z.string().min(1).max(3_000_000),
              mimeType: z.enum(["image/png", "image/jpeg", "image/webp"]),
            })
            .optional(),
          removeAvatar: z.boolean().optional(),
          studyRemindersEnabled: z.boolean().optional(),
          inAppAlertsEnabled: z.boolean().optional(),
          emailNotificationsEnabled: z.boolean().optional(),
          themePreference: z.enum(["light", "dark", "system"]).optional(),
          username: z.string().trim().max(32).optional(),
          languagePreference: z.enum(["en", "fr", "es"]).optional(),
          highContrastEnabled: z.boolean().optional(),
          safeLearningMode: z.boolean().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        let avatarUrl: string | null | undefined;
        if (input.removeAvatar) avatarUrl = null;
        if (input.avatar) {
          const buffer = Buffer.from(input.avatar.base64, "base64");
          validateAvatarPayload(buffer, input.avatar.mimeType);
          const upload = await storagePut(
            avatarStorageKey(
              ctx.user.openId,
              input.avatar.mimeType,
              `${Date.now()}-${crypto.randomUUID()}`
            ),
            buffer,
            input.avatar.mimeType
          );
          avatarUrl = upload.url;
        }

        return updateUserSettings(ctx.user.openId, {
          name: input.name ? normalizeDisplayName(input.name) : undefined,
          username:
            input.username === undefined
              ? undefined
              : input.username
                ? normalizeUsername(input.username)
                : null,
          avatarUrl,
          ...toNotificationFlags(input),
          themePreference: input.themePreference,
          languagePreference: input.languagePreference,
          highContrastEnabled: input.highContrastEnabled,
          safeLearningMode: input.safeLearningMode,
        });
      }),
    beginEmailChange: protectedProcedure
      .input(z.object({ email: z.string().trim().email().max(320) }))
      .mutation(({ ctx, input }) => beginEmailChange(ctx.user.id, input.email)),
    verifyEmailChange: protectedProcedure
      .input(z.object({ otp: z.string().trim().regex(/^\d{6}$/) }))
      .mutation(async ({ ctx, input }) => {
        await verifyEmailChange(ctx.user.id, input.otp);
        return updateUserSettings(ctx.user.openId, {});
      }),
    exportData: protectedProcedure.query(async ({ ctx }) => {
      const studyData = await exportUserData(ctx.user.id);
      return {
        exportedAt: new Date().toISOString(),
        profile: {
          name: ctx.user.name,
          username: ctx.user.username,
          email: ctx.user.email,
          languagePreference: ctx.user.languagePreference,
          safeLearningMode: ctx.user.safeLearningMode,
        },
        ...studyData,
      };
    }),
    deleteAllChats: protectedProcedure.mutation(({ ctx }) =>
      deleteAllConversations(ctx.user.id)
    ),
    deleteAccount: protectedProcedure
      .input(z.object({ confirmation: z.literal("DELETE") }))
      .mutation(async ({ ctx, input }) => {
        if (input.confirmation !== "DELETE") {
          throw new Error("Account deletion confirmation is required.");
        }
        const deleted = await deleteUserAccount(ctx.user.id);
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
        return deleted;
      }),
  }),
  materials: router({
    list: protectedProcedure.query(({ ctx }) => listMaterials(ctx.user.id)),
    upload: protectedProcedure
      .input(materialInput)
      .mutation(({ ctx, input }) => uploadMaterial(ctx.user.id, input)),
    delete: protectedProcedure
      .input(z.object({ materialId: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        deleteMaterial(ctx.user.id, input.materialId)
      ),
  }),
  ai: router({
    summarize: protectedProcedure
      .input(z.object({ materialId: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        generateSummary(ctx.user.id, input.materialId)
      ),
    latestSummary: protectedProcedure
      .input(z.object({ materialId: z.number().int().positive() }))
      .query(({ ctx, input }) =>
        getLatestSummary(ctx.user.id, input.materialId)
      ),
    flashcards: protectedProcedure
      .input(z.object({ materialId: z.number().int().positive() }))
      .query(({ ctx, input }) => listFlashcards(ctx.user.id, input.materialId)),
    generateFlashcards: protectedProcedure
      .input(
        z.object({
          materialId: z.number().int().positive(),
          count: z.number().int().min(4).max(15).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        generateFlashcards(ctx.user.id, input.materialId, input.count)
      ),
  }),
  quizzes: router({
    list: protectedProcedure.query(({ ctx }) => listQuizzes(ctx.user.id)),
    get: protectedProcedure
      .input(z.object({ quizId: z.number().int().positive() }))
      .query(({ ctx, input }) => getQuiz(ctx.user.id, input.quizId)),
    generate: protectedProcedure
      .input(
        z.object({
          materialId: z.number().int().positive(),
          count: z.number().int().min(10).max(30).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        generateQuiz(ctx.user.id, input.materialId, input.count)
      ),
    submit: protectedProcedure
      .input(
        z.object({
          quizId: z.number().int().positive(),
          answers: z.record(z.string(), z.string()),
          questionTimings: z
            .record(z.string(), z.number().int().min(0).max(3600))
            .optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        submitQuiz(
          ctx.user.id,
          input.quizId,
          input.answers,
          input.questionTimings
        )
      ),
    history: protectedProcedure.query(({ ctx }) => getQuizHistory(ctx.user.id)),
    shareResult: protectedProcedure
      .input(
        z.object({
          attemptId: z.number().int().positive(),
          origin: z.string().url(),
        })
      )
      .mutation(({ ctx, input }) =>
        createQuizAttemptShare(ctx.user.id, input.attemptId, input.origin)
      ),
  }),
  voice: router({
    transcribe: protectedProcedure
      .input(
        z.object({
          base64: z.string().min(1),
          mimeType: z.string().min(1),
          language: z.string().max(10).optional(),
        })
      )
      .mutation(({ ctx, input }) => transcribeVoice(ctx.user.id, input)),
  }),
  chat: router({
    list: protectedProcedure.query(({ ctx }) => listConversations(ctx.user.id)),
    history: protectedProcedure
      .input(z.object({ conversationId: z.number().int().positive() }))
      .query(({ ctx, input }) =>
        getConversation(ctx.user.id, input.conversationId)
      ),
    send: protectedProcedure
      .input(
        z.object({
          conversationId: z.number().int().positive().optional(),
          materialIds: z.array(z.number().int().positive()).max(5),
          message: z.string().trim().min(1).max(4000),
          webSearch: z.boolean().optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        chat(ctx.user.id, {
          ...input,
          languagePreference: ctx.user.languagePreference,
          safeLearningMode: ctx.user.safeLearningMode === 1,
        })
      ),
    delete: protectedProcedure
      .input(z.object({ conversationId: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        deleteConversation(ctx.user.id, input.conversationId)
      ),
  }),
  plans: router({
    list: protectedProcedure.query(({ ctx }) => listPlans(ctx.user.id)),
    create: protectedProcedure
      .input(
        z.object({
          title: z.string().trim().min(1).max(255),
          description: z.string().trim().max(2000).optional(),
          startDate: z.coerce.date(),
          endDate: z.coerce.date(),
          tasks: z
            .array(
              z.object({
                title: z.string().trim().min(1).max(255),
                description: z.string().trim().max(1000).optional(),
                dueAt: z.coerce.date(),
                estimatedMinutes: z.number().int().min(5).max(480).optional(),
              })
            )
            .max(30),
        })
      )
      .mutation(({ ctx, input }) => createPlan(ctx.user.id, input)),
    toggleTask: protectedProcedure
      .input(
        z.object({
          taskId: z.number().int().positive(),
          status: z.enum(["todo", "in_progress", "completed"]),
        })
      )
      .mutation(({ ctx, input }) =>
        toggleTask(ctx.user.id, input.taskId, input.status)
      ),
    scheduleReminder: protectedProcedure
      .input(z.object({ taskId: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        scheduleTaskReminder(
          ctx.user.id,
          input.taskId,
          parseCookie(ctx.req.headers.cookie ?? "")[COOKIE_NAME] ?? ""
        )
      ),
    cancelReminder: protectedProcedure
      .input(z.object({ taskId: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        cancelTaskReminder(
          ctx.user.id,
          input.taskId,
          parseCookie(ctx.req.headers.cookie ?? "")[COOKIE_NAME] ?? ""
        )
      ),
    share: protectedProcedure
      .input(
        z.object({
          planId: z.number().int().positive(),
          origin: z.string().url(),
        })
      )
      .mutation(({ ctx, input }) =>
        createPlanShare(ctx.user.id, input.planId, input.origin)
      ),
  }),
  dashboard: router({
    overview: protectedProcedure.query(({ ctx }) => getOverview(ctx.user.id)),
  }),
  analytics: router({
    overview: protectedProcedure.query(({ ctx }) => getAnalytics(ctx.user.id)),
  }),
  shares: router({
    get: publicProcedure
      .input(z.object({ token: z.string().min(20).max(96) }))
      .query(({ input }) => getSharedResource(input.token)),
  }),
});

export type AppRouter = typeof appRouter;
