"use client";

import Link from "next/link";
import type { RoleDashboard } from "@pixelmart/shared";
import { formatUsd } from "@/lib/catalog";
import { ChartCard, HorizontalBars, TimeSeriesChart } from "./charts";

const BRAND = "#38bdf8";
const AMBER = "#fbbf24";
const EMERALD = "#34d399";

const categoryBars = (overview: RoleDashboard) =>
  overview.charts.categoryRevenue.map((item) => ({
    label: item.name,
    value: item.revenue,
    display: `${formatUsd(item.revenue)} · ${item.units} sold`,
  }));

/** Shared chart grid; each role receives its own aggregated series. */
export function DashboardCharts({ overview }: { overview: RoleDashboard }) {
  const { charts, role } = overview;
  const isBuyer = role === "buyer";
  const isSeller = role === "seller";

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {isSeller ? (
          <TimeSeriesChart
            title="Sales & estimated earnings"
            description="Paid orders · estimated earnings after the 10% platform commission"
            points={charts.revenueSeries.map((point) => ({
              ...point,
              netEarnings: point.revenue - point.commission,
            }))}
            series={[
              { key: "revenue", label: "Gross sales", color: BRAND },
              { key: "netEarnings", label: "Net earnings", color: EMERALD },
            ]}
            format={formatUsd}
          />
        ) : (
          <TimeSeriesChart
            title={isBuyer ? "Your spending over time" : "Sales & commission over time"}
            description="Computed from paid orders in the selected range"
            points={charts.revenueSeries}
            series={
              isBuyer
                ? [{ key: "revenue", label: "Spent", color: BRAND }]
                : [
                    { key: "revenue", label: "Gross sales", color: BRAND },
                    { key: "commission", label: "Commission", color: AMBER },
                  ]
            }
            format={formatUsd}
          />
        )}
        {charts.userSeries ? (
          <TimeSeriesChart
            title="New users over time"
            description="Registrations in the selected range"
            points={charts.userSeries}
            series={[{ key: "users", label: "New users", color: EMERALD }]}
            format={(value) => String(value)}
          />
        ) : (
          <HorizontalBars
            title="Revenue by category"
            description="Paid order items grouped by product category"
            items={categoryBars(overview)}
          />
        )}
      </div>

      <div className={`grid gap-4 sm:grid-cols-2 ${isBuyer ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
        <HorizontalBars
          title="Order status"
          items={charts.orderStatus.map((item) => ({
            label: item.status.replace("_", " "),
            value: item.count,
            display: String(item.count),
          }))}
        />
        <HorizontalBars
          title="Rating distribution"
          description="Visible reviews"
          items={charts.ratingDistribution.map((item) => ({
            label: `★ ${item.rating}`,
            value: item.count,
            display: String(item.count),
          }))}
          color="bg-amber-400"
        />
        {overview.role === "admin" && (
          <HorizontalBars
            title="Products by category"
            description="Product counts across the catalog"
            items={overview.productCategoryDistribution.map((item) => ({
              label: item.name,
              value: item.products,
              display: `${item.products} ${item.products === 1 ? "product" : "products"}`,
            }))}
          />
        )}
        <ChartCard
          title={isSeller ? "Best-selling products" : "Top products"}
          description={isSeller ? "Ranked by paid units sold" : "Ranked by paid revenue"}
        >
          <div className="space-y-2 text-sm">
            {overview.topProducts.length === 0 ? (
              <p className="text-xs text-slate-500">No paid sales in this range yet.</p>
            ) : (
              overview.topProducts.map((product) => (
                <div key={product.id} className="flex items-center justify-between gap-2">
                  <span className="truncate text-slate-300">{product.title}</span>
                  <span className="shrink-0 font-medium text-white">
                    {isSeller
                      ? `${product.units} ${product.units === 1 ? "sale" : "sales"}`
                      : formatUsd(product.revenue)}
                  </span>
                </div>
              ))
            )}
          </div>
        </ChartCard>
        {role === "admin" && (
          <ChartCard title="Moderation queue" description="Live pending counts">
            <div className="space-y-3 text-sm">
              <Link
                href="/admin/applications"
                className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 hover:border-brand-400/40"
              >
                <span className="text-slate-300">Seller applications</span>
                <span className="font-semibold text-amber-300">
                  {overview.pendingCounts.applications}
                </span>
              </Link>
              <Link
                href="/admin/products"
                className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 hover:border-brand-400/40"
              >
                <span className="text-slate-300">Products in review</span>
                <span className="font-semibold text-amber-300">
                  {overview.pendingCounts.products}
                </span>
              </Link>
            </div>
          </ChartCard>
        )}
      </div>
    </div>
  );
}
