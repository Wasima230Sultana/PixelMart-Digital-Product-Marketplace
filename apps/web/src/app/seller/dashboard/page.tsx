import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { parseDashboardFilters } from "@/lib/dashboard-filters";

export const metadata: Metadata = { title: "Seller dashboard — PixelMart" };

export default async function SellerDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  return (
    <DashboardView
      role="seller"
      pathname="/seller/dashboard"
      initial={parseDashboardFilters(params, ["orders", "products", "reviews"])}
    />
  );
}
