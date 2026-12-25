"use client";

import { useCallback, useState } from "react";
import { Sparkles } from "lucide-react";
import type { RecommendationsResponse } from "@pixelmart/shared";
import { ProductCard } from "@/components/products/product-card";
import { Badge } from "@/components/ui/badge";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { useAsyncData } from "@/hooks/use-async-data";
import { aiApi } from "@/lib/ai-api";

/**
 * Reusable recommendation shelf. Shows Gemini picks when available and clearly
 * labels the real bestseller fallback otherwise. Never touches any AI key.
 */
export function RecommendationsSection({
  q,
  productId,
  limit = 4,
  title = "Picked for you",
  description = "Suggestions built from real approved products in the catalog.",
  className = "mx-auto max-w-6xl px-4 py-12",
  gridClassName = "grid gap-4 sm:grid-cols-2 lg:grid-cols-4",
}: {
  q?: string;
  productId?: string;
  limit?: number;
  title?: string;
  description?: string;
  className?: string;
  gridClassName?: string;
}) {
  const [reloadKey, setReloadKey] = useState(0);
  const key = `${q ?? ""}:${productId ?? ""}:${limit}:${reloadKey}`;
  const fetchRecommendations = useCallback(
    () => aiApi.recommendations({ q, productId, limit }),
    [q, productId, limit],
  );
  const { data, error, loading } = useAsyncData<RecommendationsResponse>(key, fetchRecommendations);
  const isAi = data?.source === "gemini";

  return (
    <section className={className}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-widest text-brand-400">
            <Sparkles className="h-3.5 w-3.5" />
            {isAi ? "AI recommendations" : "Recommendations"}
          </p>
          <h2 className="mt-1 text-2xl font-semibold text-white">{title}</h2>
          <p className="mt-1 text-sm text-slate-400">{description}</p>
        </div>
        <Badge variant={isAi ? "brand" : "neutral"}>{isAi ? "Gemini picks" : "Bestsellers"}</Badge>
      </div>

      {loading && !data ? (
        <LoadingPanel label="Finding products for you…" />
      ) : error && !data ? (
        <ErrorPanel message={error} onRetry={() => setReloadKey((value) => value + 1)} />
      ) : !data || data.items.length === 0 ? (
        <EmptyPanel
          title="No recommendations yet"
          description="Approved products will appear here once the catalog has items."
        />
      ) : (
        <>
          {error && <p className="mb-3 text-xs text-amber-300">{error}</p>}
          <div className={gridClassName}>
            {data.items.map((item) => (
              <div key={item.productId} className="flex flex-col gap-2">
                <ProductCard product={item.product} />
                <p className="line-clamp-2 px-1 text-xs text-slate-400">{item.reason}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
