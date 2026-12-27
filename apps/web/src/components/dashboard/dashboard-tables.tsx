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
import { adminApi } from "@/lib/management-api";
import {
  commonTableQuery,
  type DashboardFilters,
  type DashboardTab,
} from "@/lib/dashboard-filters";
import { StatusBadge } from "@/components/management/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { DashboardFilterBar, type StatusOption } from "./dashboard-filter-bar";
import { DataTable, type TableColumn } from "./data-table";

type AnyRow = DashboardOrderRow | DashboardProductRow | DashboardReviewRow | DashboardUserRow;

interface ReviewModerationControls {
  reasons: Record<string, string>;
  busyId: string | null;
  onReasonChange: (reviewId: string, reason: string) => void;
  onRemove: (reviewId: string) => void;
}

interface UserManagementControls {
  selectedRoles: Record<string, Role>;
  busyId: string | null;
  busyAction: "role" | "status" | null;
  onRoleChange: (userId: string, role: Role) => void;
  onSaveRole: (user: DashboardUserRow) => void;
  onChangeStatus: (user: DashboardUserRow, status: "active" | "suspended") => void;
}

const USER_ROLES: readonly Role[] = ["buyer", "seller", "admin"];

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
const isUser = (row: AnyRow): row is DashboardUserRow => "displayName" in row && "email" in row;

function paymentLabel(status: DashboardOrderRow["status"]): string {
  if (status === "pending_payment") return "Pending";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function columnsFor(
  tab: DashboardTab,
  role: Role,
  onConfirmPayment?: (orderId: string) => void,
  confirmingId?: string | null,
  reviewModeration?: ReviewModerationControls,
  userManagementControls?: UserManagementControls,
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
      {
        header: "Moderation reason",
        cell: (row) => (isReview(row) ? (row.moderationReason ?? "—") : "—"),
      },
      ...(role === "admin" && reviewModeration
        ? [
            {
              header: "Action",
              cell: (row: AnyRow) =>
                isReview(row) && row.status === "visible" ? (
                  <div className="flex min-w-56 gap-2">
                    <Input
                      aria-label={`Removal reason for ${row.productTitle}`}
                      value={reviewModeration.reasons[row.id] ?? ""}
                      onChange={(event) =>
                        reviewModeration.onReasonChange(row.id, event.target.value)
                      }
                      placeholder="Reason required"
                      minLength={5}
                      maxLength={1000}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        reviewModeration.busyId === row.id ||
                        (reviewModeration.reasons[row.id] ?? "").trim().length < 5
                      }
                      onClick={() => reviewModeration.onRemove(row.id)}
                    >
                      {reviewModeration.busyId === row.id ? "Removing…" : "Remove"}
                    </Button>
                  </div>
                ) : (
                  "—"
                ),
            },
          ]
        : []),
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
    ...(role === "admin" && userManagementControls
      ? [
          {
            header: "Details",
            cell: (row: AnyRow) => {
              if (!isUser(row)) return "—";
              const selectedRole = userManagementControls.selectedRoles[row.id] ?? row.role;
              const isBusy = userManagementControls.busyId === row.id;
              const isSavingRole = isBusy && userManagementControls.busyAction === "role";
              const isUpdatingStatus = isBusy && userManagementControls.busyAction === "status";

              return (
                <details className="min-w-56">
                  <summary className="cursor-pointer text-brand-300 hover:text-brand-200">
                    View details
                  </summary>
                  <div className="mt-3 space-y-3 rounded-lg border border-white/10 bg-ink-900 p-3">
                    <dl className="space-y-2 text-xs">
                      <div>
                        <dt className="text-slate-500">Name</dt>
                        <dd className="text-slate-200">{row.displayName}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Email</dt>
                        <dd className="text-slate-200">{row.email}</dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Account status</dt>
                        <dd>
                          <StatusBadge status={row.status} />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500">Registration date</dt>
                        <dd className="text-slate-200">{shortDate(row.createdAt)}</dd>
                      </div>
                    </dl>
                    <div className="space-y-2">
                      <Label htmlFor={`user-role-${row.id}`}>Role</Label>
                      <Select
                        id={`user-role-${row.id}`}
                        value={selectedRole}
                        disabled={isBusy}
                        onChange={(event) =>
                          userManagementControls.onRoleChange(row.id, event.target.value as Role)
                        }
                      >
                        {USER_ROLES.map((userRole) => (
                          <option key={userRole} value={userRole}>
                            {userRole[0]?.toUpperCase()}
                            {userRole.slice(1)}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy || selectedRole === row.role}
                      onClick={() => userManagementControls.onSaveRole(row)}
                    >
                      {isSavingRole ? "Saving…" : "Save role"}
                    </Button>
                    {row.status === "active" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => userManagementControls.onChangeStatus(row, "suspended")}
                      >
                        {isUpdatingStatus ? "Blocking…" : "Block user"}
                      </Button>
                    ) : row.status === "suspended" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => userManagementControls.onChangeStatus(row, "active")}
                      >
                        {isUpdatingStatus ? "Unblocking…" : "Unblock user"}
                      </Button>
                    ) : (
                      <p className="text-xs text-slate-500">
                        Pending accounts cannot be blocked or unblocked.
                      </p>
                    )}
                  </div>
                </details>
              );
            },
          },
        ]
      : []),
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
  const [reviewReasons, setReviewReasons] = useState<Record<string, string>>({});
  const [moderatingReviewId, setModeratingReviewId] = useState<string | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<Record<string, Role>>({});
  const [changingUserId, setChangingUserId] = useState<string | null>(null);
  const [changingUserAction, setChangingUserAction] = useState<"role" | "status" | null>(null);
  const [roleNotice, setRoleNotice] = useState<string | null>(null);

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

  async function removeReview(reviewId: string): Promise<void> {
    if (moderatingReviewId) return;
    const reason = (reviewReasons[reviewId] ?? "").trim();
    if (reason.length < 5 || reason.length > 1000) {
      setConfirmError("Enter a review removal reason between 5 and 1000 characters.");
      return;
    }

    setModeratingReviewId(reviewId);
    setConfirmError(null);
    try {
      await apiPost(`/api/admin/reviews/${encodeURIComponent(reviewId)}/remove`, { reason });
      setReviewReasons((current) => ({ ...current, [reviewId]: "" }));
      setReloadKey((key) => key + 1);
    } catch (cause) {
      setConfirmError(cause instanceof Error ? cause.message : "Could not remove the review.");
    } finally {
      setModeratingReviewId(null);
    }
  }

  async function saveUserRole(user: DashboardUserRow): Promise<void> {
    if (changingUserId) return;
    const role = selectedRoles[user.id] ?? user.role;
    if (role === user.role) return;

    setChangingUserId(user.id);
    setChangingUserAction("role");
    setConfirmError(null);
    setRoleNotice(null);
    try {
      await adminApi.changeUserRole(user.id, role);
      setSelectedRoles((current) => ({ ...current, [user.id]: role }));
      setRoleNotice("User role updated.");
      setReloadKey((key) => key + 1);
    } catch (cause) {
      setConfirmError(cause instanceof Error ? cause.message : "Could not update the user role.");
    } finally {
      setChangingUserId(null);
      setChangingUserAction(null);
    }
  }

  async function changeUserStatus(
    user: DashboardUserRow,
    status: "active" | "suspended",
  ): Promise<void> {
    if (changingUserId) return;

    setChangingUserId(user.id);
    setChangingUserAction("status");
    setConfirmError(null);
    setRoleNotice(null);
    try {
      await adminApi.changeUserStatus(user.id, status);
      setRoleNotice(status === "suspended" ? "User blocked." : "User unblocked.");
      setReloadKey((key) => key + 1);
    } catch (cause) {
      setConfirmError(cause instanceof Error ? cause.message : "Could not update the user status.");
    } finally {
      setChangingUserId(null);
      setChangingUserAction(null);
    }
  }

  return (
    <div className="space-y-4">
      {confirmError && (
        <p className="rounded-lg border border-red-400/25 bg-red-400/5 px-4 py-2 text-sm text-red-200">
          {confirmError}
        </p>
      )}
      {roleNotice && (
        <p
          role="status"
          className="rounded-lg border border-emerald-400/25 bg-emerald-400/5 px-4 py-2 text-sm text-emerald-200"
        >
          {roleNotice}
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
        columns={columnsFor(
          activeTab,
          role,
          confirmPayment,
          confirmingId,
          {
            reasons: reviewReasons,
            busyId: moderatingReviewId,
            onReasonChange: (reviewId, reason) =>
              setReviewReasons((current) => ({ ...current, [reviewId]: reason })),
            onRemove: (reviewId) => void removeReview(reviewId),
          },
          {
            selectedRoles,
            busyId: changingUserId,
            busyAction: changingUserAction,
            onRoleChange: (userId, nextRole) => {
              setRoleNotice(null);
              setSelectedRoles((current) => ({ ...current, [userId]: nextRole }));
            },
            onSaveRole: (user) => void saveUserRole(user),
            onChangeStatus: (user, status) => void changeUserStatus(user, status),
          },
        )}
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
