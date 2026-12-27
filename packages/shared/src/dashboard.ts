/** Shared dashboard contracts, filters and the platform commission rule. */

import { z } from "zod";
import {
  ORDER_STATUSES,
  PRODUCT_STATUSES,
  REVIEW_STATUSES,
  ROLES,
  USER_STATUSES,
  type OrderStatus,
  type ProductStatus,
  type ReviewStatus,
  type Role,
  type UserStatus,
} from "./constants.js";

/** Platform fee applied to each gross item price (cents); seller receives the rest. */
export const PLATFORM_COMMISSION_RATE = 0.1;
export const commissionCents = (grossCents: number): number =>
  Math.round(grossCents * PLATFORM_COMMISSION_RATE);
export const sellerNetCents = (grossCents: number): number =>
  grossCents - commissionCents(grossCents);

export const DASHBOARD_RANGES = ["30d", "90d", "12m"] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const text = z.string().trim().max(120);

const baseQuery = z
  .object({
    q: text.optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
    range: z.enum(DASHBOARD_RANGES).optional(),
    rating: z.coerce.number().int().min(1).max(5).optional(),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict();

/** Only known status values are accepted — client cannot inject role or user ids. */
export const dashboardOverviewQuerySchema = baseQuery.pick({ range: true });
export const dashboardOrderQuerySchema = baseQuery.extend({
  status: z.enum(ORDER_STATUSES).optional(),
});
export const dashboardProductQuerySchema = baseQuery.extend({
  status: z.enum(PRODUCT_STATUSES).optional(),
});
export const dashboardReviewQuerySchema = baseQuery.extend({
  status: z.enum(REVIEW_STATUSES).optional(),
});
export const dashboardUserQuerySchema = baseQuery.extend({
  role: z.enum(ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
});

export type DashboardOrderQuery = z.infer<typeof dashboardOrderQuerySchema>;
export type DashboardProductQuery = z.infer<typeof dashboardProductQuerySchema>;
export type DashboardReviewQuery = z.infer<typeof dashboardReviewQuerySchema>;
export type DashboardUserQuery = z.infer<typeof dashboardUserQuerySchema>;

export interface StatMetric {
  label: string;
  value: number;
  format: "currency" | "number" | "decimal";
  hint?: string;
}

export interface TimeSeriesPoint {
  date: string;
  revenue: number;
  commission: number;
  orders: number;
}

export interface UserSeriesPoint {
  date: string;
  users: number;
}

export interface CategoryRevenuePoint {
  name: string;
  revenue: number;
  units: number;
}

export interface ProductCategoryPoint {
  name: string;
  products: number;
}

export interface StatusPoint {
  status: string;
  count: number;
}

export interface RatingPoint {
  rating: number;
  count: number;
}

export interface ReviewStats {
  visible: number;
  hidden: number;
  averageRating: number;
  distribution: RatingPoint[];
}

export interface TopProductPoint {
  id: string;
  title: string;
  slug: string;
  revenue: number;
  units: number;
}

export interface DashboardChartData {
  revenueSeries: TimeSeriesPoint[];
  userSeries?: UserSeriesPoint[];
  categoryRevenue: CategoryRevenuePoint[];
  orderStatus: StatusPoint[];
  ratingDistribution: RatingPoint[];
}

export interface PaginatedTable<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface DashboardOrderRow {
  id: string;
  orderNumber: string;
  buyerName: string;
  status: OrderStatus;
  total: number;
  currency: string;
  itemCount: number;
  products: string[];
  createdAt: string;
  grossAmount?: number;
  commission?: number;
  netAmount?: number;
}

export interface DashboardProductRow {
  id: string;
  title: string;
  slug: string;
  status: ProductStatus;
  rejectionReason?: string;
  price: number;
  salesCount: number;
  revenue: number;
  averageRating: number;
  reviewCount: number;
  sellerName?: string;
  categoryName?: string;
  createdAt: string;
}

export interface DashboardReviewRow {
  id: string;
  productId: string;
  productSlug: string;
  productTitle: string;
  buyerName: string;
  rating: number;
  title?: string;
  body: string;
  status: ReviewStatus;
  moderationReason?: string;
  createdAt: string;
}

export interface DashboardUserRow {
  id: string;
  displayName: string;
  email: string;
  role: Role;
  status: UserStatus;
  createdAt: string;
}

export interface BuyerDashboard {
  role: "buyer";
  generatedAt: string;
  range: DashboardRange;
  stats: StatMetric[];
  charts: DashboardChartData;
  topProducts: TopProductPoint[];
  recentOrders: DashboardOrderRow[];
  recentReviews: DashboardReviewRow[];
}

export interface SellerDashboard {
  role: "seller";
  generatedAt: string;
  range: DashboardRange;
  stats: StatMetric[];
  charts: DashboardChartData;
  topProducts: TopProductPoint[];
  productStatus: StatusPoint[];
  recentOrders: DashboardOrderRow[];
  recentReviews: DashboardReviewRow[];
}

export interface AdminDashboard {
  role: "admin";
  generatedAt: string;
  range: DashboardRange;
  stats: StatMetric[];
  charts: DashboardChartData;
  productCategoryDistribution: ProductCategoryPoint[];
  topProducts: TopProductPoint[];
  pendingCounts: { applications: number; products: number };
  recentOrders: DashboardOrderRow[];
  recentReviews: DashboardReviewRow[];
}

export type RoleDashboard = BuyerDashboard | SellerDashboard | AdminDashboard;
