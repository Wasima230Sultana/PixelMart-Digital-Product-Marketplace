import { createAuthClient } from "better-auth/react";

/**
 * The browser talks to Better Auth mounted inside the Express server.
 * Cookies are httpOnly, so `credentials: include` is required for cross-port
 * requests (localhost:3000 -> localhost:4000).
 */
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
  fetchOptions: { credentials: "include" },
});

export const { signIn, signUp, useSession, getSession } = authClient;

export interface ProfileUpdate {
  displayName: string;
  avatarUrl?: string;
}

export const PROFILE_UPDATED_EVENT = "pixelmart:profile-updated";

export function notifyProfileUpdated(profile: ProfileUpdate): void {
  if (typeof window === "undefined") return;

  window.dispatchEvent(
    new CustomEvent<ProfileUpdate>(PROFILE_UPDATED_EVENT, {
      detail: profile,
    }),
  );
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

let cachedToken: string | undefined;
let inFlight: Promise<string | undefined> | undefined;

/**
 * Exchange the httpOnly session cookie for a short-lived JWT.
 *
 * The cookie stays private to the browser; the JWT is kept in memory only
 * (never localStorage), so a page reload simply fetches a fresh one. Requests
 * to the token endpoint are deduplicated while one is in flight.
 */
export function getAccessToken(forceRefresh = false): Promise<string | undefined> {
  if (!forceRefresh && cachedToken) return Promise.resolve(cachedToken);
  if (inFlight) return inFlight;

  inFlight = (async (): Promise<string | undefined> => {
    try {
      const response = await fetch(`${API_URL}/api/auth/token`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) {
        cachedToken = undefined;
        return undefined;
      }
      const body = (await response.json()) as { token?: string };
      cachedToken = body.token;
      return cachedToken;
    } catch {
      cachedToken = undefined;
      return undefined;
    }
  })().finally(() => {
    inFlight = undefined;
  });

  return inFlight;
}

export function clearAccessToken(): void {
  cachedToken = undefined;
}

/** Always clear the in-memory JWT when ending the session. */
export async function logout() {
  const result = await authClient.signOut();
  clearAccessToken();
  return result;
}
