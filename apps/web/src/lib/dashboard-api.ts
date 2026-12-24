import type {
  DashboardOrderQuery,
  DashboardOrderRow,
  DashboardProductQuery,
  DashboardProductRow,
  DashboardRange,
  DashboardReviewQuery,
  DashboardReviewRow,
  DashboardUserQuery,
  DashboardUserRow,
  PaginatedTable,
  RoleDashboard,
} from "@pixelmart/shared";
import { apiGet } from "./api";
import { queryString } from "./public-api";

/** Local runtime constant keeps the shared package's Zod runtime out of the client bundle. */
export const DASHBOARD_RANGES = ["30d", "90d", "12m"] as const;
export type DashboardRangeValue = (typeof DASHBOARD_RANGES)[number];

export const dashboardApi = {
  overview: (range: DashboardRange) =>
    apiGet<RoleDashboard>(`/api/dashboard/overview${queryString({ range })}`),
  orders: (query: Partial<DashboardOrderQuery>) =>
    apiGet<PaginatedTable<DashboardOrderRow>>(`/api/dashboard/orders${queryString(query)}`),
  products: (query: Partial<DashboardProductQuery>) =>
    apiGet<PaginatedTable<DashboardProductRow>>(`/api/dashboard/products${queryString(query)}`),
  reviews: (query: Partial<DashboardReviewQuery>) =>
    apiGet<PaginatedTable<DashboardReviewRow>>(`/api/dashboard/reviews${queryString(query)}`),
  users: (query: Partial<DashboardUserQuery>) =>
    apiGet<PaginatedTable<DashboardUserRow>>(`/api/dashboard/users${queryString(query)}`),
};
