import { createHash, randomUUID } from "node:crypto";
import { parse as parseCookieHeader } from "cookie";
import { eq } from "drizzle-orm";
import type { Express, Request, Response } from "express";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { users } from "../drizzle/schema";
import { getDb } from "./db";
import { getSessionCookieOptions } from "./_core/cookies";
import { sdk } from "./_core/sdk";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

const GOOGLE_STATE_COOKIE = "__Host-google_direct_state";
const LOCAL_GOOGLE_STATE_COOKIE = "google_direct_state";
const GOOGLE_CALLBACK_PATH = "/api/auth/google/callback";
const GOOGLE_AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const PRODUCTION_APP_ORIGIN = "https://aistudyapp-w3shtskz.manus.space";
const GOOGLE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs")
);

type GoogleOAuthState = { nonce: string; origin: string };

function getGoogleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("Google sign-in is not configured yet.");
  }
  return { clientId, clientSecret };
}

export function normalizeGoogleOrigin(rawOrigin: string) {
  const url = new URL(rawOrigin);
  const isLocal = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (isLocal && process.env.NODE_ENV !== "production") {
    return url.origin;
  }
  if (url.origin !== PRODUCTION_APP_ORIGIN) {
    throw new Error("Google sign-in origin is not authorized.");
  }
  return url.origin;
}

function getGoogleStateCookieName(req: Request) {
  return req.secure || req.headers["x-forwarded-proto"] === "https"
    ? GOOGLE_STATE_COOKIE
    : LOCAL_GOOGLE_STATE_COOKIE;
}

export function encodeGoogleOAuthState(state: GoogleOAuthState) {
  return Buffer.from(JSON.stringify(state)).toString("base64url");
}

export function decodeGoogleOAuthState(rawState: string): GoogleOAuthState | null {
  try {
    const parsed = JSON.parse(
      Buffer.from(rawState, "base64url").toString("utf8")
    ) as Partial<GoogleOAuthState>;
    if (
      typeof parsed.nonce !== "string" ||
      !parsed.nonce ||
      typeof parsed.origin !== "string" ||
      !parsed.origin
    ) {
      return null;
    }
    return { nonce: parsed.nonce, origin: normalizeGoogleOrigin(parsed.origin) };
  } catch {
    return null;
  }
}

export function buildGoogleAuthorizationUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
}) {
  const params = new URLSearchParams({
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: input.state,
    prompt: "select_account",
  });
  return `${GOOGLE_AUTHORIZE_URL}?${params.toString()}`;
}

function getCallbackUrl(origin: string) {
  return `${origin}${GOOGLE_CALLBACK_PATH}`;
}

function redirectWithError(res: Response, origin: string) {
  res.redirect(302, `${origin}/?authError=google`);
}

async function getGoogleProfile(code: string, redirectUri: string) {
  const { clientId, clientSecret } = getGoogleConfig();
  const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) throw new Error("Google authorization could not be completed.");
  const tokenPayload = (await tokenResponse.json()) as { id_token?: string };
  if (!tokenPayload.id_token) throw new Error("Google did not return an identity token.");

  const verified = await jwtVerify(tokenPayload.id_token, GOOGLE_JWKS, {
    audience: clientId,
    issuer: ["https://accounts.google.com", "accounts.google.com"],
  });
  const { sub, email, email_verified: emailVerified, name, picture } = verified.payload;
  if (
    typeof sub !== "string" ||
    typeof email !== "string" ||
    emailVerified !== true
  ) {
    throw new Error("Google did not return a verified email address.");
  }
  return {
    subject: sub,
    email: email.toLowerCase(),
    name:
      typeof name === "string" && name.trim()
        ? name.trim().slice(0, 120)
        : email.split("@")[0] || "Student",
    avatarUrl: typeof picture === "string" ? picture.slice(0, 1024) : null,
  };
}

async function findOrCreateGoogleUser(profile: Awaited<ReturnType<typeof getGoogleProfile>>) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const bySubject = await db
    .select()
    .from(users)
    .where(eq(users.googleSubject, profile.subject))
    .limit(1);
  if (bySubject[0]) {
    await db
      .update(users)
      .set({ lastSignedIn: new Date(), avatarUrl: profile.avatarUrl ?? bySubject[0].avatarUrl })
      .where(eq(users.id, bySubject[0].id));
    return { ...bySubject[0], lastSignedIn: new Date() };
  }

  const byEmail = await db
    .select()
    .from(users)
    .where(eq(users.email, profile.email))
    .limit(1);
  if (byEmail[0]) {
    await db
      .update(users)
      .set({
        googleSubject: profile.subject,
        avatarUrl: profile.avatarUrl ?? byEmail[0].avatarUrl,
        lastSignedIn: new Date(),
      })
      .where(eq(users.id, byEmail[0].id));
    return { ...byEmail[0], googleSubject: profile.subject, lastSignedIn: new Date() };
  }

  const openId = `google_${createHash("sha256").update(profile.subject).digest("hex").slice(0, 57)}`;
  await db.insert(users).values({
    openId,
    googleSubject: profile.subject,
    name: profile.name,
    email: profile.email,
    avatarUrl: profile.avatarUrl,
    loginMethod: "google",
    emailVerifiedAt: new Date(),
    lastSignedIn: new Date(),
  });
  const created = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  if (!created[0]) throw new Error("Google account could not be created.");
  return created[0];
}

export function registerGoogleAuthRoutes(app: Express) {
  app.get("/api/auth/google/start", (req: Request, res: Response) => {
    try {
      const origin = normalizeGoogleOrigin(String(req.query.origin ?? ""));
      const nonce = randomUUID();
      const state = encodeGoogleOAuthState({ origin, nonce });
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(getGoogleStateCookieName(req), nonce, {
        ...cookieOptions,
        sameSite: "lax",
        maxAge: 10 * 60 * 1000,
      });
      const { clientId } = getGoogleConfig();
      res.redirect(
        302,
        buildGoogleAuthorizationUrl({
          clientId,
          redirectUri: getCallbackUrl(origin),
          state,
        })
      );
    } catch {
      res.status(400).send("Google sign-in could not be started.");
    }
  });

  app.get("/api/auth/google/callback", async (req: Request, res: Response) => {
    const state = decodeGoogleOAuthState(String(req.query.state ?? ""));
    if (!state) {
      res.status(400).send("Invalid Google sign-in response.");
      return;
    }
    const stateCookieName = getGoogleStateCookieName(req);
    const cookieNonce = parseCookieHeader(req.headers.cookie ?? "")[stateCookieName];
    const cookieOptions = getSessionCookieOptions(req);
    res.clearCookie(stateCookieName, { ...cookieOptions });
    if (!cookieNonce || cookieNonce !== state.nonce || req.query.error) {
      redirectWithError(res, state.origin);
      return;
    }
    const code = typeof req.query.code === "string" ? req.query.code : "";
    if (!code) {
      redirectWithError(res, state.origin);
      return;
    }
    try {
      const profile = await getGoogleProfile(code, getCallbackUrl(state.origin));
      const user = await findOrCreateGoogleUser(profile);
      const sessionToken = await sdk.createSessionToken(user.openId, {
        name: user.name ?? profile.name,
      });
      res.cookie(COOKIE_NAME, sessionToken, {
        ...cookieOptions,
        maxAge: ONE_YEAR_MS,
      });
      res.redirect(302, `${state.origin}/`);
    } catch (error) {
      console.error("[GoogleAuth] Direct Google callback failed", error);
      redirectWithError(res, state.origin);
    }
  });
}
