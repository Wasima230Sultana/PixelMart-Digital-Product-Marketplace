"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import type {
  DashboardOrderRow,
  DashboardProductRow,
  DashboardReviewRow,
  DashboardUserRow,
  PaginatedTable,
  Role,
} from "@pixelmart/shared";
import { useAsyncData } from "@/hooks/use-async-data";
import { apiPost } from "@/lib/api";
import { formatUsd } from "@/lib/catalog";
import { dashboardApi } from "@/lib/dashboard-api";
import {
  commonTableQuery,
  type DashboardFilters,
  type DashboardTab,
} from "@/lib/dashboard-filters";
import { StatusBadge } from "@/components/management/status-badge";
import { Button } from "@/components/ui/button";
import { DashboardFilterBar, type StatusOption } from "./dashboard-filter-bar";
import { DataTable, type TableColumn } from "./data-table";

type AnyRow = DashboardOrderRow | DashboardProductRow | DashboardReviewRow | DashboardUserRow;

const TABS: Record<Role, readonly DashboardTab[]> = {
  buyer: ["orders", "reviews"],
  seller: ["orders", "products", "reviews"],
  admin: ["orders", "products", "reviews", "users"],
};

const STATUS_OPTIONS: Record<DashboardTab, StatusOption[]> = {
  orders: [
    { value: "paid", label: "Paid" },
    { value: "pending_payment", label: "Awaiting payment" },
    { value: "failed", label: "Failed" },
    { value: "refunded", label: "Refunded" },
  ],
  products: [
    { value: "approved", label: "Live" },
    { value: "pending_review", label: "In review" },
    { value: "draft", label: "Draft" },
    { value: "rejected", label: "Rejected" },
  ],
  reviews: [
    { value: "visible", label: "Visible" },
    { value: "hidden", label: "Hidden" },
  ],
  users: [
    { value: "active", label: "Active" },
    { value: "suspended", label: "Suspended" },
    { value: "pending", label: "Pending" },
  ],
};

const TAB_LABELS: Record<DashboardTab, string> = {
  orders: "Orders",
  products: "Products",
  reviews: "Reviews",
  users: "Users",
};

const shortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

const isOrder = (row: AnyRow): row is DashboardOrderRow => "orderNumber" in row;
const isProduct = (row: AnyRow): row is DashboardProductRow => "price" in row;
const isReview = (row: AnyRow): row is DashboardReviewRow => "rating" in row;

function paymentLabel(status: DashboardOrderRow["status"]): string {
  if (status === "pending_payment") return "Pending";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function columnsFor(
  tab: DashboardTab,
  role: Role,
  onConfirmPayment?: (orderId: string) => void,
  confirmingId?: string | null,
): TableColumn<AnyRow>[] {
  if (tab === "orders") {
    return [
      {
        header: "Order ID",
        cell: (row) =>
          isOrder(row) ? (
            <Link
              href={`/orders#${encodeURIComponent(row.id)}`}
              className="text-brand-300 hover:underline"
            >
              {row.orderNumber}
            </Link>
          ) : (
            "—"
          ),
      },
      ...(role !== "buyer"
        ? [
            {
              header: "Buyer",
              cell: (row: AnyRow) => (isOrder(row) ? row.buyerName : "—"),
            },
          ]
        : []),
      {
        header: "Order status",
        cell: (row) => (isOrder(row) ? <StatusBadge status={row.status} /> : "—"),
      },
      {
        header: "Payment status",
        cell: (row) => (isOrder(row) ? paymentLabel(row.status) : "—"),
      },
      {
        header: "Purchased products",
        cell: (row) =>
          isOrder(row) ? (
            <span className="line-clamp-2">
              {row.products.join(", ") || `${row.itemCount} item(s)`}
            </span>
          ) : (
            "—"
          ),
      },
      {
        header: "Total",
        align: "right" as const,
        cell: (row) => (isOrder(row) ? formatUsd(row.total) : "—"),
      },
      ...(role !== "buyer"
        ? [
            {
              header: "Commission",
              align: "right" as const,
              cell: (row: AnyRow) =>
                isOrder(row) && row.commission !== undefined ? formatUsd(row.commission) : "—",
            },
            {
              header: "Net",
              align: "right" as const,
              cell: (row: AnyRow) =>
                isOrder(row) && row.netAmount !== undefined ? formatUsd(row.netAmount) : "—",
            },
          ]
        : []),
      {
        header: "Date",
        cell: (row) => (isOrder(row) ? shortDate(row.createdAt) : "—"),
      },
      ...(role === "admin" && onConfirmPayment
        ? [
            {
              header: "Payment",
              cell: (row: AnyRow) =>
                isOrder(row) && row.status === "pending_payment" ? (
                  <Button
                    type="button"
                    size="sm"
                    disabled={confirmingId === row.id}
                    onClick={() => onConfirmPayment(row.id)}
                  >
                    {confirmingId === row.id ? "Verifying…" : "Verify payment"}
                  </Button>
                ) : (
                  "—"
                ),
            },
          ]
        : []),
    ];
  }

  if (tab === "products") {
    return [
      {
        header: "Product",
        cell: (row) =>
          isProduct(row) ? (
            <div>
              <p className="font-medium text-white">{row.title}</p>
              <p className="text-xs text-slate-500">{row.slug}</p>
              {role === "seller" && row.rejectionReason && (
                <p className="mt-1 max-w-64 whitespace-normal text-xs text-red-300">
                  Rejection reason: {row.rejectionReason}
                </p>
              )}
            </div>
          ) : (
            "—"
          ),
      },
      {
        header: "Status",
        cell: (row) => (isProduct(row) ? <StatusBadge status={row.status} /> : "—"),
      },
      {
        header: "Price",
        align: "right",
        cell: (row) => (isProduct(row) ? formatUsd(row.price) : "—"),
      },
      { header: "Sales", align: "right", cell: (row) => (isProduct(row) ? row.salesCount : "—") },
      {
        header: "Revenue",
        align: "right",
        cell: (row) => (isProduct(row) ? formatUsd(row.revenue) : "—"),
      },
      {
        header: "Rating",
        cell: (row) =>
          isProduct(row) ? `★ ${row.averageRating.toFixed(1)} (${row.reviewCount})` : "—",
      },
      ...(role === "admin"
        ? [
            {
              header: "Seller",
              cell: (row: AnyRow) => (isProduct(row) ? (row.sellerName ?? "Unknown seller") : "—"),
            },
          ]
        : []),
      {
        header: "Category",
        cell: (row) => (isProduct(row) ? (row.categoryName ?? "—") : "—"),
      },
    ];
  }

  if (tab === "reviews") {
    return [
      {
        header: "Product",
        cell: (row) =>
          isReview(row) && row.productSlug ? (
            <Link
              href={`/products/${encodeURIComponent(row.productSlug)}#reviews`}
              className="text-brand-300 hover:underline"
            >
              {row.productTitle}
              {role === "buyer" && (
                <span className="mt-1 block text-xs text-slate-400">Manage review</span>
              )}
            </Link>
          ) : isReview(row) ? (
            row.productTitle
          ) : (
            "—"
          ),
      },
      { header: "Buyer", cell: (row) => (isReview(row) ? row.buyerName : "—") },
      {
        header: "Rating",
        cell: (row) => (isReview(row) ? `★ ${row.rating}` : "—"),
      },
      {
        header: "Review",
        cell: (row) =>
          isReview(row) ? (
            <div className="max-w-xs">
              {row.title && <p className="font-medium text-white">{row.title}</p>}
              <p className="line-clamp-2 text-xs text-slate-400">{row.body}</p>
            </div>
          ) : (
            "—"
          ),
      },
      {
        header: "Status",
        cell: (row) => (isReview(row) ? <StatusBadge status={row.status} /> : "—"),
      },
      {
        header: "Date",
        cell: (row) => (isReview(row) ? shortDate(row.createdAt) : "—"),
      },
    ];
  }

  return [
    {
      header: "Name",
      cell: (row) => ("displayName" in row ? row.displayName : "—"),
    },
    { header: "Email", cell: (row) => ("email" in row ? row.email : "—") },
    {
      header: "Role",
      cell: (row) => ("role" in row ? <StatusBadge status={row.role} /> : "—"),
    },
    {
      header: "Status",
      cell: (row) => ("status" in row ? <StatusBadge status={row.status} /> : "—"),
    },
    {
      header: "Joined",
      cell: (row) => ("createdAt" in row ? shortDate(row.createdAt) : "—"),
    },
  ];
}

/** Role-aware tabs, filters and table data — one component for all three dashboards. */
export function DashboardTables({
  role,
  filters,
  onChange,
  onPaymentConfirmed,
}: {
  role: Role;
  filters: DashboardFilters;
  onChange: (patch: Partial<DashboardFilters>) => void;
  onPaymentConfirmed?: () => void;
}) {
  const allowedTabs = TABS[role];
  const activeTab: DashboardTab = allowedTabs.includes(filters.tab)
    ? filters.tab
    : (allowedTabs[0] ?? "orders");
  const [reloadKey, setReloadKey] = useState(0);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const activeStatus =
    activeTab === "orders"
      ? filters.orderStatus
      : activeTab === "products"
        ? filters.productStatus
        : activeTab === "reviews"
          ? filters.reviewStatus
          : filters.userStatus;

  const queryKey = JSON.stringify([
    activeTab,
    filters.range,
    filters.q,
    filters.rating,
    filters.from,
    filters.to,
    filters.page,
    activeStatus,
    filters.userRole,
    reloadKey,
  ]);

  const fetchTable = useCallback(() => {
    const base = commonTableQuery(filters);
    if (activeTab === "orders") {
      return dashboardApi.orders({ ...base, status: filters.orderStatus || undefined });
    }
    if (activeTab === "products") {
      return dashboardApi.products({ ...base, status: filters.productStatus || undefined });
    }
    if (activeTab === "reviews") {
      return dashboardApi.reviews({ ...base, status: filters.reviewStatus || undefined });
    }
    return dashboardApi.users({
      ...base,
      status: filters.userStatus || undefined,
      role: filters.userRole || undefined,
    });
  }, [activeTab, filters]);

  const {
    data: table,
    error,
    loading,
  } = useAsyncData<PaginatedTable<AnyRow>>(queryKey, fetchTable);

  async function confirmPayment(orderId: string): Promise<void> {
    if (confirmingId) return;
    setConfirmingId(orderId);
    setConfirmError(null);
    try {
      await apiPost(`/api/admin/orders/${orderId}/confirm-payment`);
      setReloadKey((key) => key + 1);
      onPaymentConfirmed?.();
    } catch (cause) {
      setConfirmError(cause instanceof Error ? cause.message : "Could not confirm payment");
    } finally {
      setConfirmingId(null);
    }
  }

  return (
    <div className="space-y-4">
      {confirmError && (
        <p className="rounded-lg border border-red-400/25 bg-red-400/5 px-4 py-2 text-sm text-red-200">
          {confirmError}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {allowedTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => onChange({ tab, page: 1 })}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab
                ? "bg-brand-500 text-ink-950"
                : "border border-white/10 bg-ink-900 text-slate-300 hover:bg-white/5"
            }`}
          >
            {TAB_LABELS[tab]}
          </button>
        ))}
      </div>

      <DashboardFilterBar
        filters={{ ...filters, tab: activeTab }}
        statusOptions={STATUS_OPTIONS[activeTab]}
        statusLabel={activeTab === "users" ? "Account status" : "Status"}
        showRole={activeTab === "users"}
        onChange={onChange}
      />

      <DataTable
        title={`${TAB_LABELS[activeTab]} details`}
        description="Filtered and paginated directly in MongoDB"
        columns={columnsFor(activeTab, role, confirmPayment, confirmingId)}
        table={table}
        loading={loading}
        error={error}
        onPageChange={(page) => onChange({ page })}
        onRetry={() => setReloadKey((key) => key + 1)}
        emptyTitle={`No ${TAB_LABELS[activeTab].toLowerCase()} match these filters`}
      />
    </div>
  );
}
