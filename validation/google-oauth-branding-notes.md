# Google OAuth Branding Boundary

The current Google button sends users to the platform-managed OAuth portal through the existing `startLogin({ provider: "google" })` flow. The account chooser and its “Powered by Manus” footer are rendered by that external portal, not by AI Study Buddy, so the application cannot remove or restyle that footer.

Removing the external portal requires replacing the current Google flow with direct Google OAuth. That separate integration requires a Google Cloud OAuth client ID and client secret, exact authorized redirect URI registration for the production domain, a secure callback route with state/nonce validation, and new account-linking rules for users who previously authenticated through the existing provider.

## Official Google OAuth Requirements

Source: https://developers.google.com/identity/protocols/oauth2/web-server

Google requires the `redirect_uri` supplied during authorization to exactly match an OAuth client’s registered authorized redirect URI, including scheme, case, and trailing slash. The direct flow therefore uses the production callback `https://aistudyapp-w3shtskz.manus.space/api/auth/google/callback`.

The callback verifies a one-time state nonce against a host-only secure cookie before exchanging the authorization code, reducing OAuth CSRF and session-fixation risk. The server consumes the callback query parameters and redirects the browser to an in-app URL without exposing the authorization code to rendered page resources.
