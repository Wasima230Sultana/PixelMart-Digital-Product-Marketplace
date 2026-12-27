"use client";

import { useCallback, useEffect, useState } from "react";
import type { Role, RoleDashboard } from "@pixelmart/shared";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { RoleGate } from "@/components/management/role-gate";
import { ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { useAsyncData } from "@/hooks/use-async-data";
import { useRole } from "@/hooks/use-role";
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
    description: "Live marketplace totals, verified sales, registrations and approvals.",
  },
};

const SELLER_PRODUCT_STATUSES = [
  { status: "approved", label: "Approved", tone: "border-emerald-400/20 bg-emerald-400/5" },
  {
    status: "pending_review",
    label: "Pending review",
    tone: "border-amber-400/20 bg-amber-400/5",
  },
  { status: "draft", label: "Drafts", tone: "border-white/10 bg-white/[0.03]" },
  { status: "rejected", label: "Rejected", tone: "border-rose-400/20 bg-rose-400/5" },
] as const;

function SellerProductStatusCards({
  productStatus,
}: {
  productStatus: Extract<RoleDashboard, { role: "seller" }>["productStatus"];
}) {
  const counts = new Map(productStatus.map(({ status, count }) => [status, count]));
  const total = productStatus.reduce((sum, item) => sum + item.count, 0);

  return (
    <section aria-labelledby="seller-products-overview" className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="seller-products-overview" className="text-lg font-semibold text-white">
            Product overview
          </h2>
          <p className="mt-1 text-sm text-slate-400">Your products by review status</p>
        </div>
        <Link
          href="/seller/products"
          className="shrink-0 text-sm font-medium text-brand-300 hover:text-brand-200"
        >
          Manage products
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <div className="rounded-xl border border-brand-400/20 bg-brand-400/5 p-4">
          <p className="text-xs uppercase tracking-wide text-slate-400">Total products</p>
          <p className="mt-2 text-2xl font-semibold text-white">{total}</p>
        </div>
        {SELLER_PRODUCT_STATUSES.map(({ status, label, tone }) => (
          <div key={status} className={`rounded-xl border p-4 transition-colors ${tone}`}>
            <p className="text-xs uppercase tracking-wide text-slate-400">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-white">{counts.get(status) ?? 0}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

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
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            {heading.title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{heading.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {role === "seller" && (
            <>
              <Button asChild variant="outline" size="sm">
                <Link href="/seller/products">Manage products</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/seller/products/new">Add product</Link>
              </Button>
            </>
          )}
          {overview && (
            <p className="w-full text-xs text-slate-500 sm:text-right">
              Updated {new Date(overview.generatedAt).toLocaleTimeString()}
            </p>
          )}
        </div>
      </div>

      {loading && !overview ? (
        <LoadingPanel label="Computing dashboard statistics…" />
      ) : error && !overview ? (
        <ErrorPanel message={error} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : overview ? (
        <>
          <StatGrid stats={overview.stats} />
          {role === "seller" && overview.role === "seller" && (
            <SellerProductStatusCards productStatus={overview.productStatus} />
          )}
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

const ALL_ROLES: readonly Role[] = ["buyer", "seller", "admin"];

/**
 * Role gate is a convenience only; every dashboard API enforces role + ownership
 * on the server. Omit `role` to render the signed-in user's own live role dashboard
 * (used by `/me/dashboard`, which is reachable from the shared account layout).
 */
export function DashboardView({
  role,
  pathname,
  initial,
}: {
  role?: Role;
  pathname: string;
  initial: DashboardFilters;
}) {
  const { role: liveRole } = useRole();
  const activeRole = role ?? liveRole;

  if (!activeRole) {
    return (
      <RoleGate allow={ALL_ROLES}>
        <DashboardContent role="buyer" pathname={pathname} initial={initial} />
      </RoleGate>
    );
  }

  return (
    <RoleGate allow={[activeRole]}>
      <DashboardContent role={activeRole} pathname={pathname} initial={initial} />
    </RoleGate>
  );
}
