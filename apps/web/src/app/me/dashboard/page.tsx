import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { parseDashboardFilters } from "@/lib/dashboard-filters";

export const metadata: Metadata = { title: "Buyer dashboard — PixelMart" };

export default async function BuyerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <DashboardView
      role="buyer"
      pathname="/me/dashboard"
      initial={parseDashboardFilters(params, ["orders", "reviews"])}
    />
  );
}
