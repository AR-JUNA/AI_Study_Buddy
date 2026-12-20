import { createHash, randomBytes, randomInt, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { and, eq, gt } from "drizzle-orm";
import {
  pendingEmailChanges,
  pendingEmailRegistrations,
  pendingPasswordResets,
  users,
} from "../drizzle/schema";
import { getDb } from "./db";
import { sdk } from "./_core/sdk";

const scryptAsync = promisify(scrypt);
export const EMAIL_AUTH_LIMITS = {
  otpExpiryMs: 10 * 60 * 1000,
  resendDelayMs: 60 * 1000,
  maxOtpAttempts: 5,
  maxOtpSends: 5,
} as const;

type RegistrationInput = {
  email: string;
  name: string;
  password: string;
};

export const EMAIL_SIGN_IN_STATUS = {
  signedIn: "signed_in",
  accountNotFound: "account_not_found",
  useGoogle: "use_google",
  invalidPassword: "invalid_password",
} as const;

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function getEmailConfig() {
  const apiKey = process.env.SENDGRID_API_KEY;
  const fromEmail = process.env.SENDGRID_FROM_EMAIL;
  if (!apiKey || !fromEmail) {
    throw new Error(
      "Email verification is not ready yet. Please try again once the email sender is configured."
    );
  }
  return { apiKey, fromEmail };
}

export function isEmailAuthConfigured(
  environment: Record<string, string | undefined> = process.env
) {
  return Boolean(environment.SENDGRID_API_KEY && environment.SENDGRID_FROM_EMAIL);
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string) {
  const [salt, expected] = storedHash.split(":");
  if (!salt || !expected) return false;
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  const expectedBuffer = Buffer.from(expected, "hex");
  return (
    expectedBuffer.length === derived.length &&
    timingSafeEqual(expectedBuffer, derived)
  );
}

export function createOtp() {
  return randomInt(100_000, 1_000_000).toString();
}

export function hashOtp(email: string, otp: string) {
  return createHash("sha256")
    .update(`${normalizeEmail(email)}:${otp}:${process.env.JWT_SECRET ?? ""}`)
    .digest("hex");
}

async function deliverVerificationCode(email: string, otp: string) {
  const { apiKey, fromEmail } = getEmailConfig();
  const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email }] }],
      from: { email: fromEmail, name: "AI Study Buddy" },
      subject: "Verify your AI Study Buddy email",
      content: [
        {
          type: "text/plain",
          value: `Your AI Study Buddy verification code is ${otp}. It expires in 10 minutes. If you did not create an account, you can ignore this email.`,
        },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error("We could not send your verification code. Please try again.");
  }
}

async function deliverEmailChangeCode(email: string, otp: string) {
  const { apiKey, fromEmail } = getEmailConfig();
  const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email }] }],
      from: { email: fromEmail, name: "AI Study Buddy" },
      subject: "Confirm your AI Study Buddy email change",
      content: [
        {
          type: "text/plain",
          value: `Your AI Study Buddy email-change code is ${otp}. It expires in 10 minutes. If you did not request this change, you can ignore this email.`,
        },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error("We could not send your verification code. Please try again.");
  }
}

async function deliverPasswordResetCode(email: string, otp: string) {
  const { apiKey, fromEmail } = getEmailConfig();
  const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      personalizations: [{ to: [{ email }] }],
      from: { email: fromEmail, name: "AI Study Buddy" },
      subject: "Reset your AI Study Buddy password",
      content: [
        {
          type: "text/plain",
          value: `Your AI Study Buddy password-reset code is ${otp}. It expires in 10 minutes. If you did not request a password reset, you can ignore this email.`,
        },
      ],
    }),
  });
  if (!response.ok) {
    throw new Error("We could not send your password-reset code. Please try again.");
  }
}

export async function beginEmailRegistration(input: RegistrationInput) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing.length) {
    return { status: "existing_account" as const };
  }

  const now = new Date();
  const active = await db
    .select()
    .from(pendingEmailRegistrations)
    .where(
      and(
        eq(pendingEmailRegistrations.email, email),
        gt(pendingEmailRegistrations.expiresAt, now)
      )
    )
    .limit(1);
  if (
    active[0] &&
    now.getTime() - active[0].lastSentAt.getTime() < EMAIL_AUTH_LIMITS.resendDelayMs
  ) {
    return {
      status: "verification_pending" as const,
      retryAfterSeconds: Math.ceil(
        (EMAIL_AUTH_LIMITS.resendDelayMs -
          (now.getTime() - active[0].lastSentAt.getTime())) /
          1000
      ),
    };
  }

  const otp = createOtp();
  const passwordHash = await hashPassword(input.password);
  const sendCount = active[0] ? active[0].sendCount + 1 : 1;
  if (sendCount > EMAIL_AUTH_LIMITS.maxOtpSends) {
    throw new Error("Too many verification codes were requested. Please try later.");
  }
  await deliverVerificationCode(email, otp);
  const values = {
    email,
    name,
    passwordHash,
    otpHash: hashOtp(email, otp),
    expiresAt: new Date(now.getTime() + EMAIL_AUTH_LIMITS.otpExpiryMs),
    attemptCount: 0,
    sendCount,
    lastSentAt: now,
  };
  await db
    .insert(pendingEmailRegistrations)
    .values(values)
    .onDuplicateKeyUpdate({ set: values });
  return { status: "verification_sent" as const, retryAfterSeconds: 60 };
}

export async function verifyEmailRegistration(emailInput: string, otp: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const email = normalizeEmail(emailInput);
  const pending = await db
    .select()
    .from(pendingEmailRegistrations)
    .where(eq(pendingEmailRegistrations.email, email))
    .limit(1);
  const record = pending[0];
  if (!record || record.expiresAt.getTime() < Date.now()) {
    if (record) {
      await db
        .delete(pendingEmailRegistrations)
        .where(eq(pendingEmailRegistrations.id, record.id));
    }
    throw new Error("This verification code has expired. Request a new one.");
  }
  if (record.attemptCount >= EMAIL_AUTH_LIMITS.maxOtpAttempts) {
    await db
      .delete(pendingEmailRegistrations)
      .where(eq(pendingEmailRegistrations.id, record.id));
    throw new Error("Too many incorrect codes. Start again to request a new code.");
  }
  const expected = Buffer.from(record.otpHash, "hex");
  const received = Buffer.from(hashOtp(email, otp), "hex");
  if (!timingSafeEqual(expected, received)) {
    await db
      .update(pendingEmailRegistrations)
      .set({ attemptCount: record.attemptCount + 1 })
      .where(eq(pendingEmailRegistrations.id, record.id));
    throw new Error("That verification code is not correct.");
  }

  const openId = `email_${randomUUID().replaceAll("-", "").slice(0, 58)}`;
  await db.transaction(async tx => {
    const duplicate = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (duplicate.length) {
      throw new Error("This email already has an account. Sign in instead.");
    }
    await tx.insert(users).values({
      openId,
      name: record.name,
      email,
      passwordHash: record.passwordHash,
      emailVerifiedAt: new Date(),
      loginMethod: "email",
      lastSignedIn: new Date(),
    });
    await tx
      .delete(pendingEmailRegistrations)
      .where(eq(pendingEmailRegistrations.id, record.id));
  });
  const created = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  const user = created[0];
  if (!user) throw new Error("We could not finish creating your account.");
  return {
    user,
    sessionToken: await sdk.createSessionToken(user.openId, {
      name: user.name ?? "Student",
    }),
  };
}

export async function beginEmailChange(userId: number, emailInput: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const email = normalizeEmail(emailInput);
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    throw new Error("Enter a valid email address.");
  }

  const current = await db
    .select({ email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!current[0]) throw new Error("Account not found.");
  if (current[0].email === email) return { status: "already_current" as const };

  const existingAccount = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existingAccount.length) {
    throw new Error("This email is already linked to another account.");
  }

  const now = new Date();
  const existingByEmail = await db
    .select()
    .from(pendingEmailChanges)
    .where(eq(pendingEmailChanges.email, email))
    .limit(1);
  if (existingByEmail[0] && existingByEmail[0].userId !== userId) {
    if (existingByEmail[0].expiresAt.getTime() > now.getTime()) {
      throw new Error("This email already has a pending verification request.");
    }
    await db
      .delete(pendingEmailChanges)
      .where(eq(pendingEmailChanges.id, existingByEmail[0].id));
  }

  const active = await db
    .select()
    .from(pendingEmailChanges)
    .where(eq(pendingEmailChanges.userId, userId))
    .limit(1);
  if (
    active[0] &&
    now.getTime() - active[0].lastSentAt.getTime() < EMAIL_AUTH_LIMITS.resendDelayMs
  ) {
    return {
      status: "verification_pending" as const,
      retryAfterSeconds: Math.ceil(
        (EMAIL_AUTH_LIMITS.resendDelayMs -
          (now.getTime() - active[0].lastSentAt.getTime())) /
          1000
      ),
    };
  }

  const otp = createOtp();
  const sendCount = active[0] ? active[0].sendCount + 1 : 1;
  if (sendCount > EMAIL_AUTH_LIMITS.maxOtpSends) {
    throw new Error("Too many verification codes were requested. Please try later.");
  }
  await deliverEmailChangeCode(email, otp);
  const values = {
    userId,
    email,
    otpHash: hashOtp(email, otp),
    expiresAt: new Date(now.getTime() + EMAIL_AUTH_LIMITS.otpExpiryMs),
    attemptCount: 0,
    sendCount,
    lastSentAt: now,
  };
  await db
    .insert(pendingEmailChanges)
    .values(values)
    .onDuplicateKeyUpdate({ set: values });
  return { status: "verification_sent" as const, retryAfterSeconds: 60 };
}

export async function verifyEmailChange(userId: number, otp: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const pending = await db
    .select()
    .from(pendingEmailChanges)
    .where(eq(pendingEmailChanges.userId, userId))
    .limit(1);
  const record = pending[0];
  if (!record || record.expiresAt.getTime() < Date.now()) {
    if (record) {
      await db
        .delete(pendingEmailChanges)
        .where(eq(pendingEmailChanges.id, record.id));
    }
    throw new Error("This verification code has expired. Request a new one.");
  }
  if (record.attemptCount >= EMAIL_AUTH_LIMITS.maxOtpAttempts) {
    await db
      .delete(pendingEmailChanges)
      .where(eq(pendingEmailChanges.id, record.id));
    throw new Error("Too many incorrect codes. Start again to request a new code.");
  }
  const expected = Buffer.from(record.otpHash, "hex");
  const received = Buffer.from(hashOtp(record.email, otp), "hex");
  if (!timingSafeEqual(expected, received)) {
    await db
      .update(pendingEmailChanges)
      .set({ attemptCount: record.attemptCount + 1 })
      .where(eq(pendingEmailChanges.id, record.id));
    throw new Error("That verification code is not correct.");
  }

  await db.transaction(async tx => {
    const existing = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, record.email))
      .limit(1);
    if (existing.length && existing[0].id !== userId) {
      throw new Error("This email is already linked to another account.");
    }
    await tx
      .update(users)
      .set({ email: record.email, emailVerifiedAt: new Date() })
      .where(eq(users.id, userId));
    await tx
      .delete(pendingEmailChanges)
      .where(eq(pendingEmailChanges.id, record.id));
  });
  return { email: record.email };
}

export async function beginPasswordReset(emailInput: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const email = normalizeEmail(emailInput);
  const account = await db
    .select({
      id: users.id,
      email: users.email,
      passwordHash: users.passwordHash,
      loginMethod: users.loginMethod,
    })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  const user = account[0];

  // Keep the public response neutral so this endpoint cannot reveal whether
  // an email address is registered or uses Google instead of a password.
  if (!user || !user.email || !user.passwordHash || user.loginMethod !== "email") {
    return { status: "reset_requested" as const };
  }

  const now = new Date();
  const active = await db
    .select()
    .from(pendingPasswordResets)
    .where(eq(pendingPasswordResets.userId, user.id))
    .limit(1);
  if (
    active[0] &&
    now.getTime() - active[0].lastSentAt.getTime() < EMAIL_AUTH_LIMITS.resendDelayMs
  ) {
    return {
      status: "verification_pending" as const,
      retryAfterSeconds: Math.ceil(
        (EMAIL_AUTH_LIMITS.resendDelayMs -
          (now.getTime() - active[0].lastSentAt.getTime())) /
          1000
      ),
    };
  }

  const otp = createOtp();
  const sendCount = active[0] ? active[0].sendCount + 1 : 1;
  if (sendCount > EMAIL_AUTH_LIMITS.maxOtpSends) {
    throw new Error("Too many password-reset codes were requested. Please try later.");
  }
  await deliverPasswordResetCode(user.email, otp);
  const values = {
    userId: user.id,
    otpHash: hashOtp(user.email, otp),
    expiresAt: new Date(now.getTime() + EMAIL_AUTH_LIMITS.otpExpiryMs),
    attemptCount: 0,
    sendCount,
    lastSentAt: now,
  };
  await db
    .insert(pendingPasswordResets)
    .values(values)
    .onDuplicateKeyUpdate({ set: values });
  return { status: "reset_requested" as const };
}

export async function verifyPasswordReset(
  emailInput: string,
  otp: string,
  password: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const email = normalizeEmail(emailInput);
  const account = await db
    .select({ id: users.id, email: users.email, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  const user = account[0];
  if (!user || !user.email || !user.passwordHash) {
    throw new Error("This password-reset request is no longer available. Start again.");
  }
  const pending = await db
    .select()
    .from(pendingPasswordResets)
    .where(eq(pendingPasswordResets.userId, user.id))
    .limit(1);
  const record = pending[0];
  if (!record || record.expiresAt.getTime() < Date.now()) {
    if (record) {
      await db
        .delete(pendingPasswordResets)
        .where(eq(pendingPasswordResets.id, record.id));
    }
    throw new Error("This password-reset code has expired. Request a new one.");
  }
  if (record.attemptCount >= EMAIL_AUTH_LIMITS.maxOtpAttempts) {
    await db
      .delete(pendingPasswordResets)
      .where(eq(pendingPasswordResets.id, record.id));
    throw new Error("Too many incorrect codes. Start again to request a new code.");
  }
  const expected = Buffer.from(record.otpHash, "hex");
  const received = Buffer.from(hashOtp(user.email, otp), "hex");
  if (!timingSafeEqual(expected, received)) {
    await db
      .update(pendingPasswordResets)
      .set({ attemptCount: record.attemptCount + 1 })
      .where(eq(pendingPasswordResets.id, record.id));
    throw new Error("That password-reset code is not correct.");
  }

  await db.transaction(async tx => {
    await tx
      .update(users)
      .set({ passwordHash: await hashPassword(password) })
      .where(eq(users.id, user.id));
    await tx
      .delete(pendingPasswordResets)
      .where(eq(pendingPasswordResets.id, record.id));
  });
  return { status: "password_reset" as const };
}

export async function signInWithEmail(emailInput: string, password: string) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const email = normalizeEmail(emailInput);
  const result = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  const user = result[0];
  if (!user) {
    return { status: EMAIL_SIGN_IN_STATUS.accountNotFound } as const;
  }
  if (!user.passwordHash || user.loginMethod !== "email") {
    return { status: EMAIL_SIGN_IN_STATUS.useGoogle } as const;
  }
  if (!(await verifyPassword(password, user.passwordHash))) {
    return { status: EMAIL_SIGN_IN_STATUS.invalidPassword } as const;
  }
  await db
    .update(users)
    .set({ lastSignedIn: new Date() })
    .where(eq(users.id, user.id));
  return {
    status: EMAIL_SIGN_IN_STATUS.signedIn,
    user,
    sessionToken: await sdk.createSessionToken(user.openId, {
      name: user.name ?? "Student",
    }),
  };
}
