"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { GoogleIcon } from "@/components/ui/google-icon";
import { clearAccessToken, signIn } from "@/lib/auth-client";
import { safeRedirectPath } from "@/lib/safe-redirect";

// Public flag only — no secret is exposed. Set to "false" to hide the provider.
const GOOGLE_ENABLED = process.env.NEXT_PUBLIC_GOOGLE_ENABLED !== "false";

/** Friendly text for the errors Better Auth sends back to `errorCallbackURL`. */
function describeError(code: string | null): string {
  const message = code ?? "Google sign-in was cancelled";
  if (/access_denied|cancelled|popup/i.test(message)) {
    return "Google sign-in was cancelled. Try again whenever you are ready.";
  }
  return `Google sign-in failed: ${message}`;
}

/**
 * One OAuth button shared by login and register. Better Auth handles the
 * redirect, creates the buyer record through the same database hook, and
 * returns to the requested in-app destination with a fresh httpOnly session cookie.
 */
export function SocialAuth({
  label = "Continue with Google",
  mode,
}: {
  label?: string;
  mode: "login" | "register";
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Better Auth redirects here with ?error=... when Google rejects the flow.
    const params = new URLSearchParams(window.location.search);
    const reason = params.get("error_description") ?? params.get("error");
    if (reason) queueMicrotask(() => setError(describeError(reason)));
  }, []);

  if (!GOOGLE_ENABLED) return null;

  async function handleClick(): Promise<void> {
    setError(null);
    setLoading(true);
    clearAccessToken(); // never carry another account's JWT into the new session

    try {
      const origin = window.location.origin;
      const next =
        mode === "register"
          ? "/me"
          : safeRedirectPath(new URLSearchParams(window.location.search).get("next"));
      const result = await signIn.social({
        provider: "google",
        callbackURL: `${origin}${next}`,
        errorCallbackURL: `${origin}${window.location.pathname}${window.location.search}`,
      });

      if (result.error) {
        setError(result.error.message ?? "Could not start Google sign-in");
        setLoading(false);
      }
      // On success the client redirects to Google; keep the spinner until then.
    } catch {
      setError("Google sign-in is unavailable. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => void handleClick()}
        disabled={loading}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <GoogleIcon className="h-4 w-4" />
        )}
        {loading ? "Redirecting…" : label}
      </Button>
      {error && (
        <Alert variant="error" role="alert">
          {error}
        </Alert>
      )}
    </div>
  );
}
