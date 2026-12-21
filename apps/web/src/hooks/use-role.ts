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
export function useRole(): { role: Role | null; loading: boolean; signedIn: boolean } {
  const { data: session, isPending } = useSession();
  const [fetchedRole, setFetchedRole] = useState<Role | null>(null);
  const [loadingRole, setLoadingRole] = useState(true);

  useEffect(() => {
    if (isPending || !session) return;
    let active = true;
    apiGet<Me>("/api/me")
      .then((me) => {
        if (active) setFetchedRole(me.role);
      })
      .catch(() => {
        if (active) setFetchedRole(null);
      })
      .finally(() => {
        if (active) setLoadingRole(false);
      });
    return () => {
      active = false;
    };
  }, [session, isPending]);

  return {
    role: session ? fetchedRole : null,
    loading: isPending || (Boolean(session) && loadingRole),
    signedIn: Boolean(session),
  };
}
