"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  CalendarDays,
  Check,
  FileText,
  LockKeyhole,
  LogOut,
  Mail,
  PackageCheck,
  Pencil,
  Phone,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import type { Role } from "@pixelmart/shared";

import { logout, notifyProfileUpdated, useSession } from "@/lib/auth-client";
import { ApiError, apiGet, apiPatch } from "@/lib/api";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { PhotoField } from "@/components/auth/photo-field";

interface Profile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  phone?: string;
  bio?: string;
  role: Role;
  status: "active" | "suspended" | "pending";
}

const ROLE_LABEL: Record<Role, string> = {
  buyer: "Buyer",
  seller: "Seller",
  admin: "Admin",
};

const ROLE_VARIANT = {
  buyer: "brand",
  seller: "warning",
  admin: "success",
} as const;

function DetailRow({
  icon: Icon,
  label,
  value,
  multiline = false,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
  multiline?: boolean;
}) {
  return (
    <div className="flex items-start gap-3 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/5 text-slate-400">
        <Icon className="h-4 w-4" />
      </span>

      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
        <p
          className={
            multiline
              ? "whitespace-pre-wrap text-sm text-slate-200"
              : "truncate text-sm text-slate-200"
          }
        >
          {value}
        </p>
      </div>
    </div>
  );
}

export default function AccountPage() {
  const router = useRouter();
  const { data: session, isPending, refetch } = useSession();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [owned, setOwned] = useState<{
    forId: string;
    count: number;
  } | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [imageDraft, setImageDraft] = useState("");
  const [phoneDraft, setPhoneDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const sessionId = session?.user.id;
  const loading = Boolean(session && !profile && !error);

  const ownedCount = owned && profile && owned.forId === profile.id ? owned.count : null;

  // Redirect users who are not logged in.
  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login?next=/me");
    }
  }, [isPending, session, router]);

  // Load the current user's profile.
  useEffect(() => {
    if (!sessionId) return;

    let active = true;

    apiGet<Profile>("/api/me")
      .then((data) => {
        if (active) {
          setProfile(data);
        }
      })
      .catch((cause: unknown) => {
        if (!active) return;

        if (cause instanceof ApiError && cause.code === "UNAUTHORIZED") {
          router.replace("/login?next=/me");
          return;
        }

        setError(cause instanceof Error ? cause.message : "Could not load your account.");
      });

    return () => {
      active = false;
    };
  }, [sessionId, reloadKey, router]);

  // Load the buyer's owned products.
  useEffect(() => {
    if (profile?.role !== "buyer") return;

    let active = true;

    apiGet<{ productIds: string[] }>("/api/me/owned-products")
      .then((data) => {
        if (active) {
          setOwned({
            forId: profile.id,
            count: data.productIds.length,
          });
        }
      })
      .catch(() => {
        if (active) {
          setOwned({
            forId: profile.id,
            count: 0,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [profile?.id, profile?.role]);

  function retry(): void {
    setProfile(null);
    setError(null);
    setReloadKey((current) => current + 1);
  }

  function startEditing(): void {
    setNameDraft(profile?.displayName ?? "");
    setImageDraft(profile?.avatarUrl || session?.user.image || "");
    setPhoneDraft(profile?.phone ?? "");
    setBioDraft(profile?.bio ?? "");
    setSaveError(null);
    setSavedNotice(false);
    setEditing(true);
  }

  // PhotoField uploads and saves the image through the backend.
  // This callback updates the page preview after the upload succeeds.
  function handlePhotoChange(url: string): void {
    setImageDraft(url);

    const displayName = profile?.displayName ?? name;
    notifyProfileUpdated({
      displayName,
      avatarUrl: url,
    });

    setProfile((current) =>
      current
        ? {
            ...current,
            avatarUrl: url,
          }
        : current,
    );
  }

  async function saveProfile(): Promise<void> {
    if (!profile || saving) return;

    const trimmedName = nameDraft.trim();

    if (!trimmedName) {
      setSaveError("Display name cannot be empty.");
      return;
    }

    setSaving(true);
    setSaveError(null);
    setSavedNotice(false);

    try {
      const updated = await apiPatch<Profile>("/api/me", {
        displayName: trimmedName,
        ...(imageDraft ? { avatarUrl: imageDraft } : {}),
        phone: phoneDraft.trim(),
        bio: bioDraft.trim(),
      });

      const savedProfile = {
        ...updated,
        // Keep the latest uploaded photo if the PATCH response
        // does not include avatarUrl.
        avatarUrl: updated.avatarUrl ?? profile.avatarUrl ?? imageDraft ?? undefined,
      };

      setProfile(savedProfile);
      notifyProfileUpdated({
        displayName: savedProfile.displayName,
        avatarUrl: savedProfile.avatarUrl,
      });

      setEditing(false);
      setSavedNotice(true);

      await refetch();
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not update your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout(): Promise<void> {
    await logout();
    router.replace("/");
    router.refresh();
  }

  if (isPending || loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-12">
        <LoadingPanel label="Checking your session..." />
      </main>
    );
  }

  if (error && !profile) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-12">
        <ErrorPanel message={error} onRetry={retry} />
      </main>
    );
  }

  if (!profile) return null;

  const name = profile.displayName || session?.user.name || "Your account";

  const image = profile.avatarUrl || session?.user.image || undefined;

  return (
    <main className="relative min-h-[calc(100vh-4rem)] overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute right-0 top-0 h-72 w-72 rounded-full bg-brand-500/10 blur-3xl"
      />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="relative mx-auto max-w-5xl px-4 py-10 sm:py-14"
      >
        {/* Account header */}
        <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar className="h-14 w-14 rounded-2xl bg-gradient-to-br from-brand-400 to-indigo-400 text-lg font-bold text-ink-950 shadow-lg shadow-brand-500/20">
              <AvatarImage src={image} alt={name} />

              <AvatarFallback className="rounded-2xl bg-transparent text-inherit">
                {name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-brand-400">
                My account
              </p>

              <h1 className="mt-1 text-2xl font-semibold text-white sm:text-3xl">{name}</h1>
            </div>
          </div>

          <Button variant="outline" onClick={() => void handleLogout()}>
            <LogOut className="h-4 w-4" />
            Log out
          </Button>
        </header>

        {/* Account status */}
        <div className="mt-8 flex flex-wrap gap-2">
          <Badge variant={ROLE_VARIANT[profile.role]}>
            <ShieldCheck className="h-3.5 w-3.5" />
            {ROLE_LABEL[profile.role]}
          </Badge>

          <Badge variant={profile.status === "active" ? "success" : "danger"}>
            {profile.status === "active" ? "Active" : "Blocked"}
          </Badge>
        </div>

        {profile.status !== "active" && (
          <div className="mt-6 rounded-xl border border-red-400/25 bg-red-400/5 px-5 py-4 text-sm text-red-200">
            This account is blocked. Contact support to restore access.
          </div>
        )}

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {/* Profile details */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <UserRound className="h-4 w-4 text-brand-400" />
                Profile details
              </CardTitle>

              {!editing && (
                <Button type="button" variant="outline" size="sm" onClick={startEditing}>
                  <Pencil className="h-3.5 w-3.5" />
                  Edit profile
                </Button>
              )}
            </CardHeader>

            <CardContent className="divide-y divide-white/5">
              {editing ? (
                <div className="space-y-5 py-3">
                  <div className="space-y-2">
                    <label
                      htmlFor="display-name"
                      className="text-xs uppercase tracking-wide text-slate-500"
                    >
                      Display name
                    </label>

                    <input
                      id="display-name"
                      type="text"
                      value={nameDraft}
                      maxLength={80}
                      disabled={saving}
                      onChange={(event) => setNameDraft(event.target.value)}
                      className="h-10 w-full rounded-lg border border-white/15 bg-ink-950 px-3 text-sm text-white outline-none focus:border-brand-400 disabled:opacity-50"
                    />
                  </div>

                  <PhotoField
                    id="profile-photo"
                    value={imageDraft}
                    name={nameDraft || name}
                    disabled={saving}
                    onChange={handlePhotoChange}
                  />

                  <div className="space-y-2">
                    <label
                      htmlFor="profile-phone"
                      className="text-xs uppercase tracking-wide text-slate-500"
                    >
                      Phone
                    </label>
                    <input
                      id="profile-phone"
                      type="tel"
                      value={phoneDraft}
                      maxLength={30}
                      disabled={saving}
                      onChange={(event) => setPhoneDraft(event.target.value)}
                      className="h-10 w-full rounded-lg border border-white/15 bg-ink-950 px-3 text-sm text-white outline-none focus:border-brand-400 disabled:opacity-50"
                    />
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="profile-bio"
                      className="text-xs uppercase tracking-wide text-slate-500"
                    >
                      Bio
                    </label>
                    <textarea
                      id="profile-bio"
                      value={bioDraft}
                      maxLength={500}
                      rows={4}
                      disabled={saving}
                      onChange={(event) => setBioDraft(event.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-ink-950 px-3 py-2 text-sm text-white outline-none focus:border-brand-400 disabled:opacity-50"
                    />
                  </div>

                  {saveError && <p className="text-xs text-red-300">{saveError}</p>}

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={saving || !nameDraft.trim()}
                      onClick={() => void saveProfile()}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {saving ? "Saving..." : "Save changes"}
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={saving}
                      onClick={() => {
                        setNameDraft(profile.displayName);
                        setImageDraft(profile.avatarUrl || session?.user.image || "");
                        setPhoneDraft(profile.phone ?? "");
                        setBioDraft(profile.bio ?? "");
                        setSaveError(null);
                        setEditing(false);
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel
                    </Button>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-500">
                    Your photo is saved immediately after a successful upload. Your display name is
                    saved when you select Save changes.
                  </p>
                </div>
              ) : (
                <DetailRow
                  icon={UserRound}
                  label="Display name"
                  value={profile.displayName || "Not set"}
                />
              )}

              {savedNotice && !editing && (
                <p className="py-2 text-xs text-emerald-300">Profile updated successfully.</p>
              )}

              <DetailRow icon={Mail} label="Email" value={profile.email} />

              {!editing && (
                <>
                  <DetailRow icon={Phone} label="Phone" value={profile.phone || "Not provided"} />
                  <DetailRow
                    icon={FileText}
                    label="Bio"
                    value={profile.bio || "Not provided"}
                    multiline
                  />
                </>
              )}

              <DetailRow icon={CalendarDays} label="Account ID" value={profile.id} />
            </CardContent>
          </Card>

          {/* Security - unchanged */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <LockKeyhole className="h-4 w-4 text-brand-400" />
                Security
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-4 text-sm leading-relaxed text-slate-400">
              <p>
                Your session cookie stays private to the browser. Protected requests use a
                short-lived JWT verified against the server&apos;s published keys.
              </p>

              <p>
                Your role and status are read from the database on every request — changing a
                client-side value cannot grant access.
              </p>

              <Badge variant="neutral" className="mt-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                Session verified
              </Badge>
            </CardContent>
          </Card>

          {/* Your library - unchanged */}
          <Card className="md:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-lg">
                <PackageCheck className="h-4 w-4 text-brand-400" />
                Your library
              </CardTitle>
            </CardHeader>

            <CardContent>
              {profile.role === "buyer" ? (
                ownedCount === null ? (
                  <LoadingPanel label="Checking your purchases..." />
                ) : ownedCount === 0 ? (
                  <EmptyPanel
                    title="No products yet"
                    description="Purchased products will appear here and stay available to download."
                  />
                ) : (
                  <p className="rounded-xl border border-brand-400/20 bg-brand-400/5 px-5 py-6 text-sm text-brand-100">
                    You own {ownedCount} {ownedCount === 1 ? "product" : "products"}.
                  </p>
                )
              ) : (
                <EmptyPanel
                  title="Buying is reserved for buyers"
                  description="Your role focuses on selling or moderation, not purchasing."
                />
              )}
            </CardContent>
          </Card>
        </div>
      </motion.div>
    </main>
  );
}
