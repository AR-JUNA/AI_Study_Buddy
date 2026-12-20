import {
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing the Manus OAuth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }).unique(),
  username: varchar("username", { length: 32 }).unique(),
  googleSubject: varchar("googleSubject", { length: 255 }).unique(),
  passwordHash: varchar("passwordHash", { length: 255 }),
  emailVerifiedAt: timestamp("emailVerifiedAt"),
  avatarUrl: varchar("avatarUrl", { length: 1024 }),
  studyRemindersEnabled: int("studyRemindersEnabled").default(1).notNull(),
  inAppAlertsEnabled: int("inAppAlertsEnabled").default(1).notNull(),
  emailNotificationsEnabled: int("emailNotificationsEnabled").default(1).notNull(),
  themePreference: mysqlEnum("themePreference", ["light", "dark", "system"])
    .default("system")
    .notNull(),
  languagePreference: mysqlEnum("languagePreference", ["en", "fr", "es"])
    .default("en")
    .notNull(),
  highContrastEnabled: int("highContrastEnabled").default(0).notNull(),
  safeLearningMode: int("safeLearningMode").default(1).notNull(),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const pendingEmailRegistrations = mysqlTable(
  "pendingEmailRegistrations",
  {
    id: int("id").autoincrement().primaryKey(),
    email: varchar("email", { length: 320 }).notNull().unique(),
    name: varchar("name", { length: 255 }).notNull(),
    passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
    otpHash: varchar("otpHash", { length: 64 }).notNull(),
    expiresAt: timestamp("expiresAt").notNull(),
    attemptCount: int("attemptCount").default(0).notNull(),
    sendCount: int("sendCount").default(1).notNull(),
    lastSentAt: timestamp("lastSentAt").defaultNow().notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  }
);

export const pendingEmailChanges = mysqlTable("pendingEmailChanges", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  email: varchar("email", { length: 320 }).notNull().unique(),
  otpHash: varchar("otpHash", { length: 64 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  attemptCount: int("attemptCount").default(0).notNull(),
  sendCount: int("sendCount").default(1).notNull(),
  lastSentAt: timestamp("lastSentAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const pendingPasswordResets = mysqlTable("pendingPasswordResets", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  otpHash: varchar("otpHash", { length: 64 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  attemptCount: int("attemptCount").default(0).notNull(),
  sendCount: int("sendCount").default(1).notNull(),
  lastSentAt: timestamp("lastSentAt").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const studyMaterials = mysqlTable("studyMaterials", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 255 }).notNull(),
  fileName: varchar("fileName", { length: 255 }).notNull(),
  mimeType: varchar("mimeType", { length: 120 }).notNull(),
  fileSize: int("fileSize").notNull(),
  storageKey: varchar("storageKey", { length: 512 }).notNull(),
  storageUrl: varchar("storageUrl", { length: 1024 }).notNull(),
  extractedText: text("extractedText"),
  status: mysqlEnum("status", ["processing", "ready", "error"])
    .default("processing")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const materialChunks = mysqlTable("materialChunks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  materialId: int("materialId")
    .notNull()
    .references(() => studyMaterials.id, { onDelete: "cascade" }),
  chunkIndex: int("chunkIndex").notNull(),
  content: text("content").notNull(),
  tokenEstimate: int("tokenEstimate").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const materialSummaries = mysqlTable("materialSummaries", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  materialId: int("materialId")
    .notNull()
    .references(() => studyMaterials.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const flashcards = mysqlTable("flashcards", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  materialId: int("materialId")
    .notNull()
    .references(() => studyMaterials.id, { onDelete: "cascade" }),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  difficulty: mysqlEnum("difficulty", ["easy", "medium", "hard"])
    .default("medium")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const quizzes = mysqlTable("quizzes", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  materialId: int("materialId")
    .notNull()
    .references(() => studyMaterials.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  topic: varchar("topic", { length: 255 }),
  questionCount: int("questionCount").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const quizQuestions = mysqlTable("quizQuestions", {
  id: int("id").autoincrement().primaryKey(),
  quizId: int("quizId")
    .notNull()
    .references(() => quizzes.id, { onDelete: "cascade" }),
  prompt: text("prompt").notNull(),
  questionType: mysqlEnum("questionType", [
    "multiple_choice",
    "true_false",
    "written",
  ])
    .default("multiple_choice")
    .notNull(),
  options: text("options").notNull(),
  correctAnswer: varchar("correctAnswer", { length: 255 }).notNull(),
  acceptedKeywords: text("acceptedKeywords"),
  explanation: text("explanation"),
  orderIndex: int("orderIndex").notNull(),
});

export const quizAttempts = mysqlTable("quizAttempts", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  quizId: int("quizId")
    .notNull()
    .references(() => quizzes.id, { onDelete: "cascade" }),
  score: int("score").notNull(),
  total: int("total").notNull(),
  answers: text("answers").notNull(),
  completedAt: timestamp("completedAt").defaultNow().notNull(),
});

export const chatConversations = mysqlTable("chatConversations", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 255 }).notNull(),
  materialIds: text("materialIds").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const chatMessages = mysqlTable("chatMessages", {
  id: int("id").autoincrement().primaryKey(),
  conversationId: int("conversationId")
    .notNull()
    .references(() => chatConversations.id, { onDelete: "cascade" }),
  userId: int("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  role: mysqlEnum("role", ["user", "assistant"]).notNull(),
  content: text("content").notNull(),
  sources: text("sources"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const studyPlans = mysqlTable("studyPlans", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  startDate: timestamp("startDate").notNull(),
  endDate: timestamp("endDate").notNull(),
  status: mysqlEnum("status", ["active", "completed", "archived"])
    .default("active")
    .notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const studyTasks = mysqlTable(
  "studyTasks",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: int("planId")
      .notNull()
      .references(() => studyPlans.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    dueAt: timestamp("dueAt").notNull(),
    estimatedMinutes: int("estimatedMinutes").default(30).notNull(),
    status: mysqlEnum("status", ["todo", "in_progress", "completed"])
      .default("todo")
      .notNull(),
    completedAt: timestamp("completedAt"),
    scheduleCronTaskUid: varchar("scheduleCronTaskUid", { length: 65 }),
    reminderEnabled: int("reminderEnabled").default(0).notNull(),
    reminderTriggeredAt: timestamp("reminderTriggeredAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    scheduleCronTaskUidIdx: index("studyTasks_scheduleCronTaskUid_idx").on(
      table.scheduleCronTaskUid
    ),
  })
);

export const shareLinks = mysqlTable(
  "shareLinks",
  {
    id: int("id").autoincrement().primaryKey(),
    token: varchar("token", { length: 96 }).notNull().unique(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    resourceType: mysqlEnum("resourceType", ["quiz_attempt", "study_plan"]).notNull(),
    resourceId: int("resourceId").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    revokedAt: timestamp("revokedAt"),
  },
  table => ({
    resourceIdx: index("shareLinks_resource_idx").on(
      table.resourceType,
      table.resourceId
    ),
  })
);

export const progressEvents = mysqlTable("progressEvents", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  eventType: mysqlEnum("eventType", [
    "material_viewed",
    "quiz_completed",
    "study_task_completed",
    "chat_question",
  ]).notNull(),
  materialId: int("materialId").references(() => studyMaterials.id, {
    onDelete: "set null",
  }),
  score: int("score"),
  metadata: text("metadata"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type StudyMaterial = typeof studyMaterials.$inferSelect;
export type InsertStudyMaterial = typeof studyMaterials.$inferInsert;
export type MaterialChunk = typeof materialChunks.$inferSelect;
export type MaterialSummary = typeof materialSummaries.$inferSelect;
export type Flashcard = typeof flashcards.$inferSelect;
export type Quiz = typeof quizzes.$inferSelect;
export type QuizQuestion = typeof quizQuestions.$inferSelect;
export type QuizAttempt = typeof quizAttempts.$inferSelect;
export type StudyPlan = typeof studyPlans.$inferSelect;
export type StudyTask = typeof studyTasks.$inferSelect;
export type ProgressEvent = typeof progressEvents.$inferSelect;
export type ShareLink = typeof shareLinks.$inferSelect;
