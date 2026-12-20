import { ApiError } from "./api";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/** Read-only fetch for public endpoints — no token or cookie needed. */
export async function publicGet<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    // Cookies are optional: a signed-in buyer gets a correct `isOwned` flag.
    credentials: "include",
    cache: "no-store",
  });
  const body = (await response.json().catch(() => ({}))) as {
    data?: T;
    error?: { message?: string; code?: string };
  };

  if (!response.ok) {
    throw new ApiError(
      body.error?.message ?? "The request could not be completed",
      body.error?.code,
    );
  }
  if (!body.data) throw new ApiError("The server returned no data");
  return body.data;
}

export function queryString(params: Record<string, string | number | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const result = query.toString();
  return result ? `?${result}` : "";
}
