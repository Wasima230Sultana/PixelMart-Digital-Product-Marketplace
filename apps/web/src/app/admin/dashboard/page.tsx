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
  return (
    <DashboardView
      role="admin"
      pathname="/admin/dashboard"
      initial={parseDashboardFilters(params, ["orders", "products", "reviews", "users"])}
    />
  );
}
