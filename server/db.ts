import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

export type UserSettingsUpdate = {
  name?: string | null;
  username?: string | null;
  avatarUrl?: string | null;
  studyRemindersEnabled?: boolean;
  inAppAlertsEnabled?: boolean;
  emailNotificationsEnabled?: boolean;
  themePreference?: "light" | "dark" | "system";
  languagePreference?: "en" | "fr" | "es";
  highContrastEnabled?: boolean;
  safeLearningMode?: boolean;
};

export async function updateUserSettings(
  openId: string,
  updates: UserSettingsUpdate
) {
  const db = await getDb();
  if (!db) {
    throw new Error("Database unavailable");
  }

  const updateSet: Record<string, unknown> = {};
  if (updates.name !== undefined) updateSet.name = updates.name;
  if (updates.username !== undefined) updateSet.username = updates.username;
  if (updates.avatarUrl !== undefined) updateSet.avatarUrl = updates.avatarUrl;
  if (updates.studyRemindersEnabled !== undefined) {
    updateSet.studyRemindersEnabled = updates.studyRemindersEnabled ? 1 : 0;
  }
  if (updates.inAppAlertsEnabled !== undefined) {
    updateSet.inAppAlertsEnabled = updates.inAppAlertsEnabled ? 1 : 0;
  }
  if (updates.emailNotificationsEnabled !== undefined) {
    updateSet.emailNotificationsEnabled = updates.emailNotificationsEnabled ? 1 : 0;
  }
  if (updates.themePreference !== undefined) {
    updateSet.themePreference = updates.themePreference;
  }
  if (updates.languagePreference !== undefined) {
    updateSet.languagePreference = updates.languagePreference;
  }
  if (updates.highContrastEnabled !== undefined) {
    updateSet.highContrastEnabled = updates.highContrastEnabled ? 1 : 0;
  }
  if (updates.safeLearningMode !== undefined) {
    updateSet.safeLearningMode = updates.safeLearningMode ? 1 : 0;
  }

  if (Object.keys(updateSet).length > 0) {
    await db.update(users).set(updateSet).where(eq(users.openId, openId));
  }

  return getUserByOpenId(openId);
}

export async function deleteUserAccount(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.delete(users).where(eq(users.id, userId));
  return { success: true } as const;
}

// TODO: add feature queries here as your schema grows.
