"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, ShieldCheck } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  clearAccessToken,
  getSession,
  notifyProfileUpdated,
  signIn,
  signUp,
} from "@/lib/auth-client";
import { apiUpload } from "@/lib/api";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { toast } from "sonner";
import { AuthShell } from "./auth-shell";
import { PasswordInput } from "./password-input";
import { SocialAuth } from "./social-auth";
import { PhotoField } from "./photo-field";

type Mode = "login" | "register";

export function AuthForm({ mode }: { mode: Mode }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError(null);
    setLoading(true);
    clearAccessToken(); // never carry another account's JWT into the new session

    try {
      const result = isRegister
        ? await signUp.email({
            name,
            email,
            password,
          })
        : await signIn.email({
            email,
            password,
          });

      if (result.error) {
        setError(result.error.message ?? "Authentication failed");
        return;
      }

      // Mobile browsers can reject the session cookie. Confirm the session was
      // actually stored before redirecting so the user gets a clear message
      // instead of being bounced back to the login page.
      const session = await getSession();
      if (!session.data?.session) {
        setError(
          "Your browser did not save the sign-in cookie. Please allow cookies for this site (and turn off third-party cookie blocking) or try another browser.",
        );
        return;
      }

      if (isRegister && photoFile) {
        const formData = new FormData();
        formData.append("image", photoFile);

        try {
          const uploaded = await apiUpload<{ avatarUrl: string }>("/api/me/avatar", formData);
          notifyProfileUpdated({
            displayName: name,
            avatarUrl: uploaded.avatarUrl,
          });
        } catch {
          toast.error(
            "Your account was created, but the photo could not be uploaded. You can add it from your account page.",
          );
        }
      }

      const next = isRegister
        ? "/me"
        : safeRedirectPath(new URLSearchParams(window.location.search).get("next"));
      // Full navigation resets the root layout's client state (session, role,
      // cart and mobile menu) with the new first-party cookie in place.
      window.location.assign(next);
    } catch {
      setError("The server is unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title={isRegister ? "Create your account" : "Welcome back"}
      description={
        isRegister
          ? "Start as a buyer in seconds. Seller and admin roles are granted only after review."
          : "Sign in to manage your purchases, reviews and account."
      }
      social={
        <SocialAuth
          mode={mode}
          label={isRegister ? "Sign up with Google" : "Sign in with Google"}
        />
      }
      footer={
        <p className="text-center text-sm text-slate-400">
          {isRegister ? "Already have an account?" : "New to PixelMart?"}{" "}
          <Link
            href={isRegister ? "/login" : "/register"}
            className="font-medium text-brand-400 transition-colors hover:text-brand-300 hover:underline"
          >
            {isRegister ? "Sign in" : "Create an account"}
          </Link>
        </p>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {isRegister && (
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>

            <Input
              id="name"
              name="name"
              autoComplete="name"
              placeholder="Ada Lovelace"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              minLength={1}
              disabled={loading}
            />
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="email">Email address</Label>

          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={loading}
          />
        </div>

        {isRegister && (
          <PhotoField
            value=""
            name={name}
            disabled={loading}
            deferUpload
            onFileSelected={setPhotoFile}
          />
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>

            {!isRegister && <span className="text-xs text-slate-500">Minimum 8 characters</span>}
          </div>

          <PasswordInput
            id="password"
            name="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            placeholder="••••••••"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
            disabled={loading}
          />
        </div>

        {error && (
          <Alert variant="error" role="alert">
            {error}
          </Alert>
        )}

        <Button type="submit" className="w-full shadow-lg shadow-brand-500/20" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Please wait…
            </>
          ) : (
            <>
              {isRegister ? "Create account" : "Sign in"}
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>

        <p className="flex items-center justify-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-brand-400" />
          Your session is verified on every request
        </p>
      </form>
    </AuthShell>
  );
}
