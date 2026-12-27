"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import { logout, PROFILE_UPDATED_EVENT, useSession, type ProfileUpdate } from "@/lib/auth-client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

function initialsOf(label: string): string {
  return label
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function SessionMenu() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState<(ProfileUpdate & { userId: string }) | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const profileUpdateVersion = useRef(0);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) return;

    const version = profileUpdateVersion.current;
    let active = true;
    apiGet<ProfileUpdate>("/api/me")
      .then((savedProfile) => {
        if (active && profileUpdateVersion.current === version) {
          setProfile({ ...savedProfile, userId });
        }
      })
      .catch(() => {
        if (active && profileUpdateVersion.current === version) {
          setProfile(null);
        }
      });
    return () => {
      active = false;
    };
  }, [session?.user.id]);

  useEffect(() => {
    const handleProfileUpdated = (event: Event): void => {
      if (!session?.user.id) return;

      profileUpdateVersion.current += 1;
      setProfile({
        ...(event as CustomEvent<ProfileUpdate>).detail,
        userId: session.user.id,
      });
    };

    window.addEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
    return () => window.removeEventListener(PROFILE_UPDATED_EVENT, handleProfileUpdated);
  }, [session?.user.id]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: PointerEvent): void => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  if (isPending) {
    return (
      <span className="h-8 w-24 animate-pulse rounded-lg bg-white/5" aria-label="Loading session" />
    );
  }

  if (!session) {
    return (
      <>
        <Link href="/login" className="hidden hover:text-white sm:inline">
          Log in
        </Link>
        <Button asChild size="sm">
          <Link href="/register">Sign up</Link>
        </Button>
      </>
    );
  }

  const activeProfile = profile?.userId === session.user.id ? profile : undefined;
  const label = activeProfile?.displayName ?? session.user.name ?? session.user.email;
  const image = activeProfile?.avatarUrl ?? session.user.image ?? undefined;

  return (
    <div className="relative" ref={container}>
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-sm text-slate-200 transition-colors hover:bg-white/10"
      >
        <Avatar className="h-6 w-6 rounded-full bg-gradient-to-br from-brand-400 to-indigo-400 text-[10px] font-bold text-ink-950">
          <AvatarImage src={image} alt={label} />
          <AvatarFallback className="bg-transparent text-inherit">
            {initialsOf(label)}
          </AvatarFallback>
        </Avatar>
        <span className="hidden max-w-32 truncate sm:inline">{label}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-56 rounded-xl border border-white/10 bg-ink-900 p-1.5 shadow-2xl shadow-black/50"
        >
          <div className="border-b border-white/10 px-3 py-2">
            <p className="truncate text-sm font-medium text-white">{label}</p>
            <p className="truncate text-xs text-slate-400">{session.user.email}</p>
          </div>
          <Link
            href="/me"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-300 hover:bg-white/5 hover:text-white"
          >
            <UserRound className="h-4 w-4" />
            My account
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              await logout();
              setOpen(false);
              router.replace("/");
              router.refresh();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-300 hover:bg-red-500/10"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
