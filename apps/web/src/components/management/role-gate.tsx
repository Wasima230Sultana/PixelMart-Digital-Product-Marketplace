"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@pixelmart/shared";
import { Button } from "@/components/ui/button";
import { ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { useRole } from "@/hooks/use-role";

/** Client-side convenience only: every protected API call is re-checked server-side. */
export function RoleGate({
  allow,
  children,
}: {
  allow: readonly Role[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { role, loading, signedIn } = useRole();

  if (loading) return <LoadingPanel label="Checking access…" />;
  if (!role || !allow.includes(role)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <ErrorPanel
          message={
            signedIn ? "Your account does not have access to this area." : "Sign in to continue."
          }
        />
        {!signedIn && (
          <div className="mt-4 flex justify-center gap-3">
            <Button asChild size="sm">
              <Link href={`/login?next=${encodeURIComponent(pathname)}`}>Log in</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/register">Create account</Link>
            </Button>
          </div>
        )}
      </div>
    );
  }
  return <>{children}</>;
}
