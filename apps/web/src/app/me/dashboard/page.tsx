import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { parseDashboardFilters } from "@/lib/dashboard-filters";

export const metadata: Metadata = { title: "My dashboard — PixelMart" };

/** Shared dashboard for any signed-in role; DashboardView resolves the live role. */
export default async function MyDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <DashboardView
      pathname="/me/dashboard"
      initial={parseDashboardFilters(params, ["orders", "products", "reviews", "users"])}
    />
  );
}
