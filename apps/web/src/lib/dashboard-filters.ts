import type { OrderStatus, ProductStatus, ReviewStatus, Role, UserStatus } from "@pixelmart/shared";
import { DASHBOARD_RANGES, type DashboardRangeValue } from "./dashboard-api";

export type DashboardTab = "orders" | "products" | "reviews" | "users";

export interface DashboardFilters {
  tab: DashboardTab;
  range: DashboardRangeValue;
  q: string;
  rating: string;
  from: string;
  to: string;
  page: number;
  orderStatus: OrderStatus | "";
  productStatus: ProductStatus | "";
  reviewStatus: ReviewStatus | "";
  userRole: Role | "";
  userStatus: UserStatus | "";
}

export const DEFAULT_FILTERS: DashboardFilters = {
  tab: "orders",
  range: "30d",
  q: "",
  rating: "",
  from: "",
  to: "",
  page: 1,
  orderStatus: "",
  productStatus: "",
  reviewStatus: "",
  userRole: "",
  userStatus: "",
};

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined): string =>
  (Array.isArray(value) ? value[0] : value) ?? "";

const OPTIONS = {
  orderStatus: ["pending_payment", "paid", "failed", "refunded"] as const,
  productStatus: ["draft", "pending_review", "approved", "rejected"] as const,
  reviewStatus: ["visible", "hidden"] as const,
  userRole: ["admin", "seller", "buyer"] as const,
  userStatus: ["active", "suspended", "pending"] as const,
} as const;

function pick<T extends string>(options: readonly T[], value: string): T | "" {
  return options.find((option) => option === value) ?? "";
}

/** URL is the source of truth, so refreshing or sharing a link preserves filters. */
export function parseDashboardFilters(
  params: Params,
  allowedTabs: readonly DashboardTab[],
): DashboardFilters {
  const tab = one(params.tab);
  const activeTab: DashboardTab = allowedTabs.includes(tab as DashboardTab)
    ? (tab as DashboardTab)
    : (allowedTabs[0] ?? "orders");
  const status = one(params.status);
  const range = one(params.range);
  const rating = one(params.rating);
  const page = Number(one(params.page));

  return {
    ...DEFAULT_FILTERS,
    tab: activeTab,
    range: DASHBOARD_RANGES.includes(range as DashboardRangeValue)
      ? (range as DashboardRangeValue)
      : "30d",
    q: one(params.q).slice(0, 120),
    rating: pick(["1", "2", "3", "4", "5"], rating),
    from: /^\d{4}-\d{2}-\d{2}$/.test(one(params.from)) ? one(params.from) : "",
    to: /^\d{4}-\d{2}-\d{2}$/.test(one(params.to)) ? one(params.to) : "",
    page: Number.isInteger(page) && page > 0 ? Math.min(page, 10_000) : 1,
    orderStatus: activeTab === "orders" ? pick(OPTIONS.orderStatus, status) : "",
    productStatus: activeTab === "products" ? pick(OPTIONS.productStatus, status) : "",
    reviewStatus: activeTab === "reviews" ? pick(OPTIONS.reviewStatus, status) : "",
    userRole: activeTab === "users" ? pick(OPTIONS.userRole, one(params.role)) : "",
    userStatus: activeTab === "users" ? pick(OPTIONS.userStatus, status) : "",
  };
}

export function dashboardQuery(filters: DashboardFilters): string {
  const params = new URLSearchParams();
  const set = (key: string, value: string | number | undefined) => {
    if (value !== undefined && value !== "" && value !== 0) params.set(key, String(value));
  };

  set("range", filters.range === "30d" ? undefined : filters.range);
  set("tab", filters.tab === "orders" ? undefined : filters.tab);
  set("q", filters.q);
  set("rating", filters.rating);
  set("from", filters.from);
  set("to", filters.to);
  set("page", filters.page > 1 ? filters.page : undefined);

  if (filters.tab === "users") {
    set("role", filters.userRole);
    set("status", filters.userStatus);
  } else if (filters.tab === "orders") {
    set("status", filters.orderStatus);
  } else if (filters.tab === "products") {
    set("status", filters.productStatus);
  } else {
    set("status", filters.reviewStatus);
  }

  const result = params.toString();
  return result ? `?${result}` : "";
}

/** Common query payload shared by every table endpoint. */
export function commonTableQuery(filters: DashboardFilters) {
  return {
    range: filters.range,
    q: filters.q || undefined,
    rating: filters.rating ? Number(filters.rating) : undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    page: filters.page,
  };
}
