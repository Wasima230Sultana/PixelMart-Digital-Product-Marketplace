"use client";

import { useCallback, useEffect, useState } from "react";
import type { Role, RoleDashboard } from "@pixelmart/shared";
import { RoleGate } from "@/components/management/role-gate";
import { ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { useAsyncData } from "@/hooks/use-async-data";
import { dashboardApi } from "@/lib/dashboard-api";
import { dashboardQuery, type DashboardFilters } from "@/lib/dashboard-filters";
import { DashboardCharts } from "./dashboard-charts";
import { DashboardTables } from "./dashboard-tables";
import { StatGrid } from "./stat-grid";

const TITLES: Record<Role, { title: string; description: string }> = {
  buyer: {
    title: "Buyer dashboard",
    description:
      "Your purchases, spending, owned downloads and reviews — computed live from MongoDB.",
  },
  seller: {
    title: "Seller dashboard",
    description: "Your sales, platform commission, net earnings and product performance.",
  },
  admin: {
    title: "Platform dashboard",
    description: "Marketplace sales, commission, user growth and moderation queues.",
  },
};

function DashboardContent({
  role,
  pathname,
  initial,
}: {
  role: Role;
  pathname: string;
  initial: DashboardFilters;
}) {
  const [filters, setFilters] = useState<DashboardFilters>(initial);
  const [reloadKey, setReloadKey] = useState(0);

  // Filters live in the URL so refreshing or sharing the page restores them.
  useEffect(() => {
    window.history.replaceState(null, "", `${pathname}${dashboardQuery(filters)}`);
  }, [filters, pathname]);

  const fetchOverview = useCallback(() => dashboardApi.overview(filters.range), [filters.range]);
  const {
    data: overview,
    error,
    loading,
  } = useAsyncData<RoleDashboard>(`${filters.range}:${reloadKey}`, fetchOverview);

  const updateFilters = useCallback((patch: Partial<DashboardFilters>) => {
    setFilters((current) => ({ ...current, ...patch, page: patch.page ?? 1 }));
  }, []);

  const heading = TITLES[role];
  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:py-12">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-brand-400">Analytics</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">{heading.title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{heading.description}</p>
        </div>
        {overview && (
          <p className="text-xs text-slate-500">
            Updated {new Date(overview.generatedAt).toLocaleTimeString()}
          </p>
        )}
      </div>

      {loading && !overview ? (
        <LoadingPanel label="Computing dashboard statistics…" />
      ) : error && !overview ? (
        <ErrorPanel message={error} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : overview ? (
        <>
          <StatGrid stats={overview.stats} />
          <DashboardCharts overview={overview} />
        </>
      ) : null}

      <DashboardTables
        role={role}
        filters={filters}
        onChange={updateFilters}
        onPaymentConfirmed={() => setReloadKey((key) => key + 1)}
      />
    </main>
  );
}

/** Role gate is a convenience only; every dashboard API enforces role + ownership on the server. */
export function DashboardView({
  role,
  pathname,
  initial,
}: {
  role: Role;
  pathname: string;
  initial: DashboardFilters;
}) {
  return (
    <RoleGate allow={[role]}>
      <DashboardContent role={role} pathname={pathname} initial={initial} />
    </RoleGate>
  );
}
