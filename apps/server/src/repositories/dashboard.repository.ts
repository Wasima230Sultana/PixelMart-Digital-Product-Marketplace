import type { Document, Filter, ObjectId } from "mongodb";

/** MongoDB driver v7 accepts plain Documents as aggregation stages. */
type PipelineStage = Document;
import {
  PLATFORM_COMMISSION_RATE,
  type CategoryRevenuePoint,
  type DashboardRange,
  type PaginatedTable,
  type ProductCategoryPoint,
  type RatingPoint,
  type ReviewStats,
  type StatusPoint,
  type TimeSeriesPoint,
  type TopProductPoint,
  type UserSeriesPoint,
} from "@pixelmart/shared";
import { collection } from "../db/collections.js";
import type { ReviewDocument } from "../db/documents.js";

export type Runner<T> = (pipeline: PipelineStage[]) => Promise<T[]>;

const runOrders: Runner<Document> = (pipeline) =>
  collection("orders")
    .aggregate<Document>(pipeline as Document[])
    .toArray();
const runProducts: Runner<Document> = (pipeline) =>
  collection("products")
    .aggregate<Document>(pipeline as Document[])
    .toArray();
const runReviews: Runner<Document> = (pipeline) =>
  collection("reviews")
    .aggregate<Document>(pipeline as Document[])
    .toArray();
const runUsers: Runner<Document> = (pipeline) =>
  collection("users")
    .aggregate<Document>(pipeline as Document[])
    .toArray();
const runApplications: Runner<Document> = (pipeline) =>
  collection("sellerApplications")
    .aggregate<Document>(pipeline as Document[])
    .toArray();

export const dashboardRepo = {
  orders: runOrders,
  products: runProducts,
  reviews: runReviews,
  users: runUsers,
  applications: runApplications,
};

export function rangeStart(range: DashboardRange = "30d"): Date {
  const days = range === "30d" ? 30 : range === "90d" ? 90 : 365;
  return new Date(Date.now() - days * 86_400_000);
}

/** Matches order creation dates against either explicit bounds or a range preset. */
export function dateMatch(
  from?: string,
  to?: string,
  defaultStart?: Date,
): Record<string, unknown> {
  const start = from ? new Date(`${from}T00:00:00.000Z`) : defaultStart;
  const end = to ? new Date(`${to}T23:59:59.999Z`) : undefined;
  if (!start && !end) return {};
  return {
    createdAt: {
      ...(start ? { $gte: start } : {}),
      ...(end ? { $lte: end } : {}),
    },
  };
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const dateKey = (range: DashboardRange) => ({
  $dateToString: {
    format: range === "12m" ? "%Y-%m" : "%Y-%m-%d",
    date: "$createdAt",
    timezone: "UTC",
  },
});

/** Exact per-item commission so table totals match overview totals to the cent. */
export const itemCommission = (itemPath: string) => ({
  $round: { $multiply: [itemPath, PLATFORM_COMMISSION_RATE] },
});

export interface DashboardScope {
  buyerId?: ObjectId;
  sellerId?: ObjectId;
}

/** Paid order items, scoped by authenticated buyer or seller when applicable. */
const paidItemStages = (start: Date, scope: DashboardScope = {}): PipelineStage[] => [
  {
    $match: {
      status: "paid",
      createdAt: { $gte: start },
      ...(scope.buyerId ? { buyerId: scope.buyerId } : {}),
      ...(scope.sellerId ? { "items.sellerId": scope.sellerId } : {}),
    },
  },
  { $unwind: "$items" },
  ...(scope.sellerId ? [{ $match: { "items.sellerId": scope.sellerId } } as PipelineStage] : []),
];

const lookupProduct: PipelineStage = {
  $lookup: { from: "products", localField: "items.productId", foreignField: "_id", as: "product" },
};

export async function revenueSummary(start: Date, scope: DashboardScope = {}) {
  const rows = await runOrders([
    ...paidItemStages(start, scope),
    {
      $group: {
        _id: null,
        grossRevenue: { $sum: "$items.price" },
        commission: { $sum: itemCommission("$items.price") },
        unitsSold: { $sum: 1 },
        orderIds: { $addToSet: "$_id" },
      },
    },
    {
      $project: {
        _id: 0,
        grossRevenue: 1,
        commission: 1,
        netRevenue: { $subtract: ["$grossRevenue", "$commission"] },
        unitsSold: 1,
        orderCount: { $size: "$orderIds" },
      },
    },
  ]);
  return (rows[0] ?? {
    grossRevenue: 0,
    commission: 0,
    netRevenue: 0,
    unitsSold: 0,
    orderCount: 0,
  }) as {
    grossRevenue: number;
    commission: number;
    netRevenue: number;
    unitsSold: number;
    orderCount: number;
  };
}

export async function revenueSeries(
  range: DashboardRange,
  scope: DashboardScope = {},
): Promise<TimeSeriesPoint[]> {
  const rows = await runOrders([
    ...paidItemStages(rangeStart(range), scope),
    {
      $group: {
        _id: dateKey(range),
        revenue: { $sum: "$items.price" },
        commission: { $sum: itemCommission("$items.price") },
        orderIds: { $addToSet: "$_id" },
      },
    },
    {
      $project: {
        _id: 0,
        date: "$_id",
        revenue: 1,
        commission: 1,
        orders: { $size: "$orderIds" },
      },
    },
    { $sort: { date: 1 } },
  ]);
  return rows as unknown as TimeSeriesPoint[];
}

export async function orderCounts(
  start: Date,
  scope: { buyerId?: ObjectId; sellerId?: ObjectId } = {},
): Promise<{ total: number; byStatus: StatusPoint[]; averagePaidTotal: number }> {
  const match: Record<string, unknown> = {
    createdAt: { $gte: start },
    ...(scope.buyerId ? { buyerId: scope.buyerId } : {}),
    ...(scope.sellerId ? { "items.sellerId": scope.sellerId } : {}),
  };
  const rows = await runOrders([
    { $match: match },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        averagePaidTotal: {
          $avg: { $cond: [{ $eq: ["$status", "paid"] }, "$total", null] },
        },
      },
    },
  ]);
  const byStatus = (await runOrders([
    { $match: match },
    { $group: { _id: "$status", count: { $sum: 1 } } },
    { $project: { _id: 0, status: "$_id", count: 1 } },
    { $sort: { count: -1 } },
  ])) as unknown as StatusPoint[];

  const summary = (rows[0] ?? { total: 0, averagePaidTotal: 0 }) as {
    total: number;
    averagePaidTotal: number | null;
  };
  return {
    total: summary.total,
    byStatus,
    averagePaidTotal: Math.round(summary.averagePaidTotal ?? 0),
  };
}

export async function userSeries(range: DashboardRange): Promise<{
  series: UserSeriesPoint[];
  totalUsers: number;
}> {
  const start = rangeStart(range);
  const [series, totals] = await Promise.all([
    runUsers([
      { $match: { createdAt: { $gte: start } } },
      { $group: { _id: dateKey(range), users: { $sum: 1 } } },
      { $project: { _id: 0, date: "$_id", users: 1 } },
      { $sort: { date: 1 } },
    ]),
    runUsers([{ $count: "value" }]),
  ]);
  return {
    series: series as unknown as UserSeriesPoint[],
    totalUsers: (totals[0]?.value as number | undefined) ?? 0,
  };
}

export async function userRoleCounts(): Promise<{ buyers: number; sellers: number }> {
  const [counts] = await runUsers([
    {
      $group: {
        _id: null,
        buyers: { $sum: { $cond: [{ $eq: ["$role", "buyer"] }, 1, 0] } },
        sellers: { $sum: { $cond: [{ $eq: ["$role", "seller"] }, 1, 0] } },
      },
    },
  ]);
  return { buyers: Number(counts?.buyers ?? 0), sellers: Number(counts?.sellers ?? 0) };
}

export async function totalProductCount(): Promise<number> {
  const [result] = await runProducts([{ $count: "value" }]);
  return Number(result?.value ?? 0);
}

export async function totalOrderCount(): Promise<number> {
  const [result] = await runOrders([{ $count: "value" }]);
  return Number(result?.value ?? 0);
}

export async function productCategoryDistribution(): Promise<ProductCategoryPoint[]> {
  const rows = await runProducts([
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
      $group: {
        _id: { $ifNull: ["$category.name", "Uncategorized"] },
        products: { $sum: 1 },
      },
    },
    { $project: { _id: 0, name: "$_id", products: 1 } },
    { $sort: { products: -1, name: 1 } },
  ]);
  return rows as unknown as ProductCategoryPoint[];
}

export async function topProducts(
  range: DashboardRange,
  scope: DashboardScope = {},
  limit = 5,
  ranking: "revenue" | "units" = "revenue",
): Promise<TopProductPoint[]> {
  const rows = await runOrders([
    ...paidItemStages(rangeStart(range), scope),
    { $group: { _id: "$items.productId", revenue: { $sum: "$items.price" }, units: { $sum: 1 } } },
    { $sort: ranking === "units" ? { units: -1, revenue: -1 } : { revenue: -1, units: -1 } },
    { $limit: limit },
    {
      $lookup: {
        from: "products",
        localField: "_id",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
    ...(scope.sellerId
      ? [{ $match: { "product.sellerId": scope.sellerId } } as PipelineStage]
      : []),
    {
      $project: {
        _id: 0,
        id: { $toString: "$_id" },
        title: { $ifNull: ["$product.title", "Removed product"] },
        slug: { $ifNull: ["$product.slug", ""] },
        revenue: 1,
        units: 1,
      },
    },
  ]);
  return rows as unknown as TopProductPoint[];
}

export async function revenueByCategory(
  range: DashboardRange,
  scope: DashboardScope = {},
): Promise<CategoryRevenuePoint[]> {
  const rows = await runOrders([
    ...paidItemStages(rangeStart(range), scope),
    lookupProduct,
    { $unwind: "$product" },
    ...(scope.sellerId
      ? [{ $match: { "product.sellerId": scope.sellerId } } as PipelineStage]
      : []),
    {
      $group: {
        _id: "$product.categoryId",
        revenue: { $sum: "$items.price" },
        units: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: "categories",
        localField: "_id",
        foreignField: "_id",
        as: "category",
      },
    },
    { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        name: { $ifNull: ["$category.name", "Uncategorized"] },
        revenue: 1,
        units: 1,
      },
    },
    { $sort: { revenue: -1 } },
  ]);
  return rows as unknown as CategoryRevenuePoint[];
}

/** Visible/hidden counts, average rating and 1-5 distribution from one facet pipeline. */
export async function reviewStats(
  scope: { buyerId?: ObjectId; sellerId?: ObjectId } = {},
): Promise<ReviewStats> {
  const prefix: PipelineStage[] = scope.sellerId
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
        { $match: { ownProduct: { $ne: [] } } },
      ]
    : [];

  const match: Filter<ReviewDocument> = {
    ...(scope.buyerId ? { buyerId: scope.buyerId } : {}),
  };
  const distributionExpr = Object.fromEntries(
    [1, 2, 3, 4, 5].map((star) => [
      `d${star}`,
      { $sum: { $cond: [{ $eq: ["$rating", star] }, 1, 0] } },
    ]),
  );

  const [result] = await runReviews([
    ...prefix,
    { $match: match },
    {
      $facet: {
        visible: [
          { $match: { status: "visible" } },
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              average: { $avg: "$rating" },
              ...distributionExpr,
            },
          },
        ],
        hidden: [{ $match: { status: "hidden" } }, { $count: "value" }],
      },
    },
  ]);
  const visible = (result?.visible as Record<string, number>[] | undefined)?.[0];
  const distribution: RatingPoint[] = [1, 2, 3, 4, 5].map((rating) => ({
    rating,
    count: Number(visible?.[`d${rating}`] ?? 0),
  }));
  return {
    visible: Number(visible?.count ?? 0),
    hidden: Number((result?.hidden as { value: number }[] | undefined)?.[0]?.value ?? 0),
    averageRating: Math.round(Number(visible?.average ?? 0) * 10) / 10,
    distribution,
  };
}

export async function ownedProductCount(buyerId: ObjectId): Promise<number> {
  const [result] = await runOrders([
    { $match: { buyerId, status: "paid" } },
    { $unwind: "$items" },
    { $group: { _id: null, productIds: { $addToSet: "$items.productId" } } },
    { $project: { _id: 0, count: { $size: "$productIds" } } },
  ]);
  return Number(result?.count ?? 0);
}

export async function buyerSpendingSeries(
  range: DashboardRange,
  buyerId: ObjectId,
): Promise<TimeSeriesPoint[]> {
  const rows = await runOrders([
    { $match: { buyerId, status: "paid", createdAt: { $gte: rangeStart(range) } } },
    {
      $group: {
        _id: dateKey(range),
        revenue: { $sum: "$total" },
        orders: { $sum: 1 },
      },
    },
    { $project: { _id: 0, date: "$_id", revenue: 1, commission: 0, orders: 1 } },
    { $sort: { date: 1 } },
  ]);
  return rows as unknown as TimeSeriesPoint[];
}

export async function productStatusCounts(sellerId?: ObjectId): Promise<StatusPoint[]> {
  return (await runProducts([
    ...(sellerId ? [{ $match: { sellerId } } as PipelineStage] : []),
    { $group: { _id: "$status", count: { $sum: 1 } } },
    { $project: { _id: 0, status: "$_id", count: 1 } },
    { $sort: { count: -1 } },
  ])) as unknown as StatusPoint[];
}

export async function pendingCounts(): Promise<{ applications: number; products: number }> {
  const [applications, products] = await Promise.all([
    runApplications([{ $match: { status: "pending" } }, { $count: "value" }]),
    runProducts([{ $match: { status: "pending_review" } }, { $count: "value" }]),
  ]);
  return {
    applications: Number(applications[0]?.value ?? 0),
    products: Number(products[0]?.value ?? 0),
  };
}

/** One reusable `$facet` pagination pipeline for every dashboard table. */
export async function paginate<T>(
  runner: Runner<Document>,
  pipeline: PipelineStage[],
  sort: Record<string, 1 | -1>,
  page: number,
  limit: number,
): Promise<PaginatedTable<T>> {
  const [result] = await runner([
    ...pipeline,
    {
      $facet: {
        items: [{ $sort: sort }, { $skip: (page - 1) * limit }, { $limit: limit }],
        total: [{ $count: "value" }],
      },
    },
  ]);
  const total = Number((result?.total as { value: number }[] | undefined)?.[0]?.value ?? 0);
  return {
    items: (result?.items ?? []) as T[],
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
