/**
 * Dashboard statistics and tables. Every public function re-checks the live
 * user's role and scopes all pipelines by the authenticated application user id.
 * No user id, role or status is ever accepted from the client.
 */

import type { Document } from "mongodb";
import type {
  AdminDashboard,
  BuyerDashboard,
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
  Role,
  RoleDashboard,
  SellerDashboard,
} from "@pixelmart/shared";
import { forbidden } from "../lib/errors.js";
import { toObjectId } from "../lib/ids.js";
import {
  dashboardRepo,
  dateMatch,
  escapeRegex,
  itemCommission,
  orderCounts,
  ownedProductCount,
  paginate,
  pendingCounts,
  productCategoryDistribution,
  productStatusCounts,
  rangeStart,
  revenueByCategory,
  revenueSeries,
  revenueSummary,
  reviewStats,
  topProducts,
  totalOrderCount,
  totalProductCount,
  userRoleCounts,
  userSeries,
  type DashboardScope,
} from "../repositories/dashboard.repository.js";
import { requireRole } from "./access.js";

export interface DashboardActor {
  userId: string;
  role: Role;
}

interface TableQuery {
  q?: string;
  from?: string;
  to?: string;
  range?: DashboardRange;
  rating?: number;
}

const ISO_FORMAT = "%Y-%m-%dT%H:%M:%S.%LZ";

/** `from`/`to` override a range preset; without either, tables stay unfiltered by date. */
function dateFilter(query: TableQuery): Record<string, unknown> {
  const start = query.from ? undefined : query.range ? rangeStart(query.range) : undefined;
  return dateMatch(query.from, query.to, start);
}

function searchClause(q: string | undefined, fields: string[]): Record<string, unknown> {
  if (!q) return {};
  const pattern = new RegExp(escapeRegex(q), "i");
  return { $or: fields.map((field) => ({ [field]: pattern })) };
}

/** Re-reads the live user document so a role/status change takes effect immediately. */
async function authorize(
  actor: DashboardActor,
  role: Role,
): Promise<ReturnType<typeof toObjectId>> {
  await requireRole(actor.userId, role);
  return toObjectId(actor.userId);
}

const orderTable = (
  scope: DashboardScope,
  query: DashboardOrderQuery,
  includeCommission: boolean,
): Promise<PaginatedTable<DashboardOrderRow>> => {
  const scopedItems = scope.sellerId
    ? {
        $filter: {
          input: "$items",
          as: "item",
          cond: { $eq: ["$$item.sellerId", scope.sellerId] },
        },
      }
    : "$items";

  const match: Document = {
    ...(scope.buyerId ? { buyerId: scope.buyerId } : {}),
    ...(scope.sellerId ? { "items.sellerId": scope.sellerId } : {}),
    ...dateFilter(query),
    ...(query.status ? { status: query.status } : {}),
    ...searchClause(query.q, ["orderNumber", "items.title"]),
  };

  const pipeline: Document[] = [
    { $match: match },
    { $set: { rows: scopedItems } },
    { $match: { "rows.0": { $exists: true } } },
    { $unwind: "$rows" },
    {
      $group: {
        _id: "$_id",
        orderNumber: { $first: "$orderNumber" },
        buyerId: { $first: "$buyerId" },
        status: { $first: "$status" },
        total: { $first: "$total" },
        currency: { $first: "$currency" },
        createdAt: { $first: "$createdAt" },
        itemCount: { $sum: 1 },
        products: { $addToSet: "$rows.title" },
        grossAmount: { $sum: "$rows.price" },
        commission: { $sum: itemCommission("$rows.price") },
      },
    },
    { $lookup: { from: "users", localField: "buyerId", foreignField: "_id", as: "buyer" } },
    { $unwind: { path: "$buyer", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        id: { $toString: "$_id" },
        orderNumber: 1,
        buyerName: { $ifNull: ["$buyer.displayName", "Unknown buyer"] },
        status: 1,
        total: 1,
        currency: 1,
        itemCount: 1,
        products: 1,
        createdAt: { $dateToString: { format: ISO_FORMAT, date: "$createdAt" } },
        ...(includeCommission
          ? {
              grossAmount: 1,
              commission: 1,
              netAmount: { $subtract: ["$grossAmount", "$commission"] },
            }
          : {}),
      },
    },
  ];

  return paginate<DashboardOrderRow>(
    dashboardRepo.orders,
    pipeline,
    { createdAt: -1 },
    query.page,
    query.limit,
  );
};

const productTable = (
  scope: DashboardScope,
  query: DashboardProductQuery,
  includeSeller: boolean,
): Promise<PaginatedTable<DashboardProductRow>> => {
  const match: Document = {
    ...(scope.sellerId ? { sellerId: scope.sellerId } : {}),
    ...dateFilter(query),
    ...(query.status ? { status: query.status } : {}),
    ...(query.rating ? { averageRating: { $gte: query.rating } } : {}),
    ...searchClause(query.q, ["title", "slug"]),
  };

  const pipeline: Document[] = [
    { $match: match },
    {
      $lookup: {
        from: "orders",
        let: { productId: "$_id" },
        pipeline: [
          { $match: { status: "paid" } },
          { $unwind: "$items" },
          { $match: { $expr: { $eq: ["$items.productId", "$$productId"] } } },
          { $group: { _id: null, revenue: { $sum: "$items.price" }, units: { $sum: 1 } } },
        ],
        as: "sales",
      },
    },
    { $unwind: { path: "$sales", preserveNullAndEmptyArrays: true } },
    ...(includeSeller
      ? [
          {
            $lookup: {
              from: "users",
              localField: "sellerId",
              foreignField: "_id",
              as: "seller",
            },
          },
          { $unwind: { path: "$seller", preserveNullAndEmptyArrays: true } },
        ]
      : []),
    {
      $lookup: {
        from: "categories",
        localField: "categoryId",
        foreignField: "_id",
        as: "category",
      },
    },
    { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        id: { $toString: "$_id" },
        title: 1,
        slug: 1,
        status: 1,
        rejectionReason: 1,
        price: 1,
        salesCount: 1,
        revenue: { $ifNull: ["$sales.revenue", 0] },
        averageRating: 1,
        reviewCount: 1,
        ...(includeSeller
          ? { sellerName: { $ifNull: ["$seller.displayName", "Unknown seller"] } }
          : {}),
        categoryName: { $ifNull: ["$category.name", "Uncategorized"] },
        createdAt: { $dateToString: { format: ISO_FORMAT, date: "$createdAt" } },
      },
    },
  ];

  return paginate<DashboardProductRow>(
    dashboardRepo.products,
    pipeline,
    { createdAt: -1 },
    query.page,
    query.limit,
  );
};

const reviewTable = (
  scope: DashboardScope,
  query: DashboardReviewQuery,
): Promise<PaginatedTable<DashboardReviewRow>> => {
  const ownProductStages: Document[] = scope.sellerId
    ? [
        {
          $lookup: {
            from: "products",
            localField: "productId",
            foreignField: "_id",
            pipeline: [{ $match: { sellerId: scope.sellerId } }, { $project: { _id: 1 } }],
            as: "ownProduct",
          },
        },
        { $match: { "ownProduct.0": { $exists: true } } },
      ]
    : [];

  const match: Document = {
    ...(scope.buyerId ? { buyerId: scope.buyerId } : {}),
    ...dateFilter(query),
    ...(query.status ? { status: query.status } : {}),
    ...(query.rating ? { rating: query.rating } : {}),
    ...searchClause(query.q, ["title", "body"]),
  };

  const pipeline: Document[] = [
    ...ownProductStages,
    { $match: match },
    {
      $lookup: {
        from: "products",
        localField: "productId",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
    { $lookup: { from: "users", localField: "buyerId", foreignField: "_id", as: "buyer" } },
    { $unwind: { path: "$buyer", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        id: { $toString: "$_id" },
        productId: { $toString: "$productId" },
        productSlug: { $ifNull: ["$product.slug", ""] },
        productTitle: { $ifNull: ["$product.title", "Removed product"] },
        buyerName: { $ifNull: ["$buyer.displayName", "Unknown buyer"] },
        rating: 1,
        title: 1,
        body: 1,
        status: 1,
        moderationReason: 1,
        createdAt: { $dateToString: { format: ISO_FORMAT, date: "$createdAt" } },
      },
    },
  ];

  return paginate<DashboardReviewRow>(
    dashboardRepo.reviews,
    pipeline,
    { createdAt: -1 },
    query.page,
    query.limit,
  );
};

const userTable = (query: DashboardUserQuery): Promise<PaginatedTable<DashboardUserRow>> => {
  const match: Document = {
    ...dateFilter(query),
    ...(query.role ? { role: query.role } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...searchClause(query.q, ["displayName", "email"]),
  };

  const pipeline: Document[] = [
    { $match: match },
    {
      $project: {
        _id: 0,
        id: { $toString: "$_id" },
        displayName: 1,
        email: 1,
        role: 1,
        status: 1,
        createdAt: { $dateToString: { format: ISO_FORMAT, date: "$createdAt" } },
      },
    },
  ];

  return paginate<DashboardUserRow>(
    dashboardRepo.users,
    pipeline,
    { createdAt: -1 },
    query.page,
    query.limit,
  );
};

async function buyerOverview(buyerId: ReturnType<typeof toObjectId>, range: DashboardRange) {
  const start = rangeStart(range);
  const [
    revenue,
    orders,
    owned,
    reviews,
    series,
    categories,
    products,
    recentOrders,
    recentReviews,
  ] = await Promise.all([
    revenueSummary(start, { buyerId }),
    orderCounts(start, { buyerId }),
    ownedProductCount(buyerId),
    reviewStats({ buyerId }),
    revenueSeries(range, { buyerId }),
    revenueByCategory(range, { buyerId }),
    topProducts(range, { buyerId }),
    orderTable({ buyerId }, { page: 1, limit: 5, range }, false),
    reviewTable({ buyerId }, { page: 1, limit: 5, range }),
  ]);

  const dashboard: BuyerDashboard = {
    role: "buyer",
    generatedAt: new Date().toISOString(),
    range,
    stats: [
      { label: "Orders placed", value: orders.total, format: "number", hint: "All statuses" },
      {
        label: "Total spent",
        value: revenue.grossRevenue,
        format: "currency",
        hint: `${revenue.unitsSold} paid items`,
      },
      { label: "Owned products", value: owned, format: "number", hint: "Paid downloads" },
      {
        label: "Reviews written",
        value: reviews.visible + reviews.hidden,
        format: "number",
        hint: `${reviews.hidden} hidden`,
      },
    ],
    charts: {
      revenueSeries: series,
      categoryRevenue: categories,
      orderStatus: orders.byStatus,
      ratingDistribution: reviews.distribution,
    },
    topProducts: products,
    recentOrders: recentOrders.items,
    recentReviews: recentReviews.items,
  };
  return dashboard;
}

async function sellerOverview(sellerId: ReturnType<typeof toObjectId>, range: DashboardRange) {
  const start = rangeStart(range);
  const scope: DashboardScope = { sellerId };
  const [
    revenue,
    orders,
    series,
    categories,
    products,
    reviews,
    status,
    recentOrders,
    recentReviews,
  ] = await Promise.all([
    revenueSummary(start, scope),
    orderCounts(start, scope),
    revenueSeries(range, scope),
    revenueByCategory(range, scope),
    topProducts(range, scope, 5, "units"),
    reviewStats(scope),
    productStatusCounts(sellerId),
    orderTable(scope, { page: 1, limit: 5, range }, true),
    reviewTable(scope, { page: 1, limit: 5, range }),
  ]);

  const dashboard: SellerDashboard = {
    role: "seller",
    generatedAt: new Date().toISOString(),
    range,
    stats: [
      {
        label: "Gross sales",
        value: revenue.grossRevenue,
        format: "currency",
        hint: `${revenue.unitsSold} units sold`,
      },
      {
        label: "Platform commission",
        value: revenue.commission,
        format: "currency",
        hint: "10% of gross sales",
      },
      {
        label: "Net earnings",
        value: revenue.netRevenue,
        format: "currency",
        hint: "After commission",
      },
      {
        label: "Orders",
        value: orders.total,
        format: "number",
        hint: `${revenue.orderCount} paid`,
      },
      {
        label: "Average product rating",
        value: reviews.averageRating,
        format: "decimal",
        hint: `${reviews.visible} visible reviews`,
      },
    ],
    charts: {
      revenueSeries: series,
      categoryRevenue: categories,
      orderStatus: orders.byStatus,
      ratingDistribution: reviews.distribution,
    },
    topProducts: products,
    productStatus: status,
    recentOrders: recentOrders.items,
    recentReviews: recentReviews.items,
  };
  return dashboard;
}

async function adminOverview(range: DashboardRange) {
  const start = rangeStart(range);
  const [
    revenue,
    orders,
    allTimeOrderCount,
    growth,
    roleCounts,
    productCount,
    series,
    categories,
    productCategories,
    products,
    reviews,
    pending,
    recentOrders,
    recentReviews,
  ] = await Promise.all([
    revenueSummary(start),
    orderCounts(start),
    totalOrderCount(),
    userSeries(range),
    userRoleCounts(),
    totalProductCount(),
    revenueSeries(range),
    revenueByCategory(range),
    productCategoryDistribution(),
    topProducts(range),
    reviewStats(),
    pendingCounts(),
    orderTable({}, { page: 1, limit: 5, range }, true),
    reviewTable({}, { page: 1, limit: 5, range }),
  ]);

  const dashboard: AdminDashboard = {
    role: "admin",
    generatedAt: new Date().toISOString(),
    range,
    stats: [
      {
        label: "Verified gross revenue",
        value: revenue.grossRevenue,
        format: "currency",
        hint: `${revenue.unitsSold} paid units · selected period`,
      },
      {
        label: "Commission earned",
        value: revenue.commission,
        format: "currency",
        hint: "10% of paid sales · selected period",
      },
      {
        label: "Seller earnings",
        value: revenue.netRevenue,
        format: "currency",
        hint: "After commission · selected period",
      },
      { label: "Total orders", value: allTimeOrderCount, format: "number" },
      { label: "Total users", value: growth.totalUsers, format: "number", hint: "All roles" },
      { label: "Total sellers", value: roleCounts.sellers, format: "number" },
      { label: "Total buyers", value: roleCounts.buyers, format: "number" },
      { label: "Total products", value: productCount, format: "number" },
      {
        label: "Pending approvals",
        value: pending.applications + pending.products,
        format: "number",
        hint: `${pending.applications} applications · ${pending.products} products`,
      },
    ],
    charts: {
      revenueSeries: series,
      userSeries: growth.series,
      categoryRevenue: categories,
      orderStatus: orders.byStatus,
      ratingDistribution: reviews.distribution,
    },
    productCategoryDistribution: productCategories,
    topProducts: products,
    pendingCounts: pending,
    recentOrders: recentOrders.items,
    recentReviews: recentReviews.items,
  };
  return dashboard;
}

/** Dispatches to the role-specific aggregation bundle after a live role check. */
export async function getDashboardOverview(
  actor: DashboardActor,
  range: DashboardRange = "30d",
): Promise<RoleDashboard> {
  if (actor.role === "buyer") return buyerOverview(await authorize(actor, "buyer"), range);
  if (actor.role === "seller") return sellerOverview(await authorize(actor, "seller"), range);
  await authorize(actor, "admin");
  return adminOverview(range);
}

export async function getDashboardOrders(
  actor: DashboardActor,
  query: DashboardOrderQuery,
): Promise<PaginatedTable<DashboardOrderRow>> {
  if (actor.role === "buyer") {
    return orderTable({ buyerId: await authorize(actor, "buyer") }, query, false);
  }
  if (actor.role === "seller") {
    return orderTable({ sellerId: await authorize(actor, "seller") }, query, true);
  }
  await authorize(actor, "admin");
  return orderTable({}, query, true);
}

export async function getDashboardProducts(
  actor: DashboardActor,
  query: DashboardProductQuery,
): Promise<PaginatedTable<DashboardProductRow>> {
  if (actor.role === "seller") {
    return productTable({ sellerId: await authorize(actor, "seller") }, query, false);
  }
  if (actor.role === "admin") {
    await authorize(actor, "admin");
    return productTable({}, query, true);
  }
  throw forbidden();
}

export async function getDashboardReviews(
  actor: DashboardActor,
  query: DashboardReviewQuery,
): Promise<PaginatedTable<DashboardReviewRow>> {
  if (actor.role === "buyer") {
    return reviewTable({ buyerId: await authorize(actor, "buyer") }, query);
  }
  if (actor.role === "seller") {
    return reviewTable({ sellerId: await authorize(actor, "seller") }, query);
  }
  await authorize(actor, "admin");
  return reviewTable({}, query);
}

export async function getDashboardUsers(
  actor: DashboardActor,
  query: DashboardUserQuery,
): Promise<PaginatedTable<DashboardUserRow>> {
  await authorize(actor, "admin");
  return userTable(query);
}
