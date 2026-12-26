const DEFAULT_REDIRECT = "/me";

export function safeRedirectPath(candidate: string | null): string {
  if (
    !candidate ||
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\")
  ) {
    return DEFAULT_REDIRECT;
  }

  return candidate;
}
