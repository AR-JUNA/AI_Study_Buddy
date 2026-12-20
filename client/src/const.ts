import { encodeOAuthState, OAUTH_STATE_COOKIE } from "@shared/const";

export { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";

export type AuthIntent = "signIn" | "signUp";

export function buildOAuthUrl(input: {
  portalUrl: string;
  appId: string;
  redirectUri: string;
  state: string;
  intent?: AuthIntent;
  provider?: "google";
}) {
  const url = new URL(`${input.portalUrl}/app-auth`);
  url.searchParams.set("appId", input.appId);
  url.searchParams.set("redirectUri", input.redirectUri);
  url.searchParams.set("state", input.state);
  url.searchParams.set("type", input.intent ?? "signIn");
  if (input.provider) url.searchParams.set("provider", input.provider);
  return url.toString();
}

/**
 * Start the Manus OAuth flow. The optional provider hint keeps Google sign-in
 * inside the Manus OAuth portal; Manus remains the only authentication system.
 */
export const startLogin = (options?: {
  intent?: AuthIntent;
  provider?: "google";
}) => {
  const oauthPortalUrl = import.meta.env.VITE_OAUTH_PORTAL_URL;
  const appId = import.meta.env.VITE_APP_ID;
  const redirectUri = `${window.location.origin}/api/oauth/callback`;
  const nonce = crypto.randomUUID();
  document.cookie = `${OAUTH_STATE_COOKIE}=${nonce}; Path=/; Max-Age=600; SameSite=None; Secure`;
  const state = encodeOAuthState({ redirectUri, nonce });
  window.location.href = buildOAuthUrl({
    portalUrl: oauthPortalUrl,
    appId,
    redirectUri,
    state,
    intent: options?.intent,
    provider: options?.provider,
  });
};

export function getDirectGoogleRequestedOrigin(origin: string, hostname: string) {
  const productionOrigin = "https://aistudyapp-w3shtskz.manus.space";
  return hostname.endsWith(".manus.computer")
    ? productionOrigin
    : origin;
}

export const startDirectGoogleLogin = () => {
  const requestedOrigin = getDirectGoogleRequestedOrigin(
    window.location.origin,
    window.location.hostname
  );
  const params = new URLSearchParams({ origin: requestedOrigin });
  window.location.assign(`/api/auth/google/start?${params.toString()}`);
};
