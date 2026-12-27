import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { parseDashboardFilters } from "@/lib/dashboard-filters";

export const metadata: Metadata = { title: "Platform dashboard — PixelMart" };

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const initial = parseDashboardFilters(params, ["orders", "products", "reviews", "users"]);
  if (params.range === undefined) initial.range = "12m";

  return <DashboardView role="admin" pathname="/admin/dashboard" initial={initial} />;
}
