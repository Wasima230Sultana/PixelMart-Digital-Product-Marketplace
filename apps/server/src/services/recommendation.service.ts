/**
 * AI recommendations: Gemini sees only approved, public product data and
 * returns product IDs. Every returned ID is validated against MongoDB before
 * any product is sent to the browser; failures fall back to real bestsellers.
 */

import { ObjectId, type Filter } from "mongodb";
import type {
  RecommendationItem,
  RecommendationQuery,
  RecommendationsResponse,
} from "@pixelmart/shared";
import type { ProductDocument } from "../db/documents.js";
import { getGeminiGateway, type GeminiGateway } from "../lib/gemini.js";
import { toIdString, toObjectId } from "../lib/ids.js";
import { logger } from "../lib/logger.js";
import { categoriesRepository } from "../repositories/categories.repository.js";
import { productsRepository } from "../repositories/products.repository.js";
import { publicFilter, toPublicSummaries } from "./catalog.service.js";

const CANDIDATE_POOL = 24;

function byId(products: ProductDocument[]): Map<string, ProductDocument> {
  const result = new Map<string, ProductDocument>();
  for (const product of products) {
    const id = product._id?.toHexString();
    if (id) result.set(id, product);
  }
  return result;
}

function cleanReason(reason: string | undefined): string | undefined {
  const value = reason
    ?.replace(/[\r\n\t]+/g, " ")
    .trim()
    .slice(0, 140);
  return value || undefined;
}

function fallbackReason(product: ProductDocument): string {
  if (product.salesCount > 0) return `Bestseller with ${product.salesCount} sales`;
  if (product.reviewCount > 0) return `Top rated at ${product.averageRating.toFixed(1)} stars`;
  return "Popular in the marketplace";
}

function buildPrompt(
  catalog: Record<string, unknown>[],
  query: RecommendationQuery,
  contextTitle?: string,
): string {
  const lines = [
    "You recommend digital products from the PixelMart catalog.",
    `Return up to ${query.limit} items as JSON: {"items":[{"productId":"...","reason":"..."}]}.`,
    "Use ONLY product ids present in the catalog below. Never invent ids, prices or ratings.",
    "Keep each reason under 120 characters and grounded in the catalog data.",
  ];
  if (query.q) {
    lines.push(
      `Buyer search request (plain language): ${JSON.stringify(query.q)}. Match the request using titles, descriptions, categories, tags, price and ratings in the catalog.`,
    );
  }
  if (contextTitle) {
    lines.push(
      `Buyer is viewing ${JSON.stringify(contextTitle)}; suggest similar complementary items.`,
    );
  }
  lines.push(`Catalog: ${JSON.stringify(catalog)}`);
  return lines.join("\n");
}

export async function getRecommendations(
  query: RecommendationQuery,
  gateway: GeminiGateway | undefined = getGeminiGateway(),
): Promise<RecommendationsResponse> {
  const filter: Filter<ProductDocument> = await publicFilter();
  const candidates = await productsRepository
    .findPublic(filter)
    .sort({ salesCount: -1, averageRating: -1, createdAt: -1 })
    .limit(CANDIDATE_POOL)
    .toArray();

  const approvedById = byId(candidates);
  const eligible = candidates.filter((product) => toIdString(product._id) !== query.productId);
  if (eligible.length === 0) return { items: [], source: "fallback" };

  const categories = await categoriesRepository.findAllActive();
  const categoryNames = new Map(
    categories.map((category) => [toIdString(category._id), category.name]),
  );

  const contextProduct = query.productId
    ? await productsRepository
        .findPublic({ ...filter, _id: toObjectId(query.productId) })
        .limit(1)
        .next()
    : null;

  const catalog = eligible.map((product) => ({
    id: toIdString(product._id),
    title: product.title,
    shortDescription: product.shortDescription,
    category: categoryNames.get(toIdString(product.categoryId)) ?? "Digital products",
    priceUsd: (product.price / 100).toFixed(2),
    tags: product.tags.slice(0, 6),
    averageRating: product.averageRating,
    salesCount: product.salesCount,
  }));

  const prompt = buildPrompt(catalog, query, contextProduct?.title);
  let suggestions: Awaited<ReturnType<GeminiGateway["suggest"]>> = [];
  if (gateway) {
    try {
      suggestions = await gateway.suggest(prompt);
    } catch {
      logger.warn({}, "Gemini recommendations failed; using bestseller fallback");
    }
  }

  // Ignore malformed, forged or non-approved IDs; dedupe while preserving AI order.
  const candidateIds: string[] = [];
  const reasons = new Map<string, string>();
  const seen = new Set<string>();
  for (const suggestion of suggestions) {
    const id = suggestion.productId;
    if (
      !ObjectId.isValid(id) ||
      id.length !== 24 ||
      id === query.productId ||
      !approvedById.has(id) ||
      seen.has(id)
    ) {
      continue;
    }
    seen.add(id);
    candidateIds.push(id);
    const reason = cleanReason(suggestion.reason);
    if (reason) reasons.set(id, reason);
    if (candidateIds.length === query.limit) break;
  }

  // Final validation against the live approved-product filter in MongoDB.
  const verified =
    candidateIds.length > 0
      ? await productsRepository
          .findPublic({ ...filter, _id: { $in: candidateIds.map(toObjectId) } })
          .toArray()
      : [];
  const verifiedById = byId(verified);

  const ordered = candidateIds.flatMap((id) => {
    const product = verifiedById.get(id);
    return product ? [product] : [];
  });

  if (ordered.length > 0) {
    const summaries = await toPublicSummaries(ordered);
    return {
      items: summaries.flatMap((product, index): RecommendationItem[] => {
        const sourceProduct = ordered[index];
        return sourceProduct
          ? [
              {
                productId: product.id,
                reason: reasons.get(product.id) ?? fallbackReason(sourceProduct),
                product,
              },
            ]
          : [];
      }),
      source: "gemini",
    };
  }

  const bestsellers = eligible.slice(0, query.limit);
  const summaries = await toPublicSummaries(bestsellers);
  return {
    items: bestsellers.flatMap((product, index): RecommendationItem[] => {
      const summary = summaries[index];
      return summary
        ? [{ productId: summary.id, reason: fallbackReason(product), product: summary }]
        : [];
    }),
    source: "fallback",
  };
}
