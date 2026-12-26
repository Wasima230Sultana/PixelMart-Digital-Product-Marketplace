"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoadingPanel } from "@/components/ui/state-panel";
import { useRole } from "@/hooks/use-role";

/** Single entry point that routes each role to its own dashboard. */
export default function DashboardIndexPage() {
  const { role, loading } = useRole();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const destination =
      role === "admin"
        ? "/admin/dashboard"
        : role === "seller"
          ? "/seller/dashboard"
          : role === "buyer"
            ? "/me/dashboard"
          : "/login?next=%2Fdashboard";
    router.replace(destination);
  }, [loading, role, router]);

  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <LoadingPanel label="Opening your dashboard…" />
    </main>
  );
}
