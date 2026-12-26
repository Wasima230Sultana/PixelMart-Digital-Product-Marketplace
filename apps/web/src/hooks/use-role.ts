"use client";

import { useEffect, useState } from "react";
import type { Role } from "@pixelmart/shared";
import { apiGet } from "@/lib/api";
import { useSession } from "@/lib/auth-client";

export interface Me {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  status: string;
}

/** Role always comes from the server, never from a client claim. */
export function useRole(): {
  role: Role | null;
  userId: string | null;
  loading: boolean;
  signedIn: boolean;
} {
  const { data: session, isPending } = useSession();
  const [authorization, setAuthorization] = useState<{
    sessionId: string;
    me: Me | null;
  } | null>(null);

  useEffect(() => {
    const sessionId = session?.user.id;
    if (isPending || !sessionId) return;
    let active = true;
    apiGet<Me>("/api/me")
      .then((me) => {
        if (active) setAuthorization({ sessionId, me });
      })
      .catch(() => {
        if (active) setAuthorization({ sessionId, me: null });
      });
    return () => {
      active = false;
    };
  }, [session?.user.id, isPending]);

  const sessionId = session?.user.id;
  const currentAuthorization =
    authorization?.sessionId === sessionId ? authorization : null;

  return {
    role: currentAuthorization?.me?.role ?? null,
    userId: currentAuthorization?.me?.id ?? null,
    loading: isPending || (Boolean(session) && currentAuthorization === null),
    signedIn: Boolean(session),
  };
}
