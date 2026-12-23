"use client";

import { useEffect, useState } from "react";
import type { ProductSummary } from "@pixelmart/shared";
import { EmptyPanel, ErrorPanel } from "@/components/ui/state-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { useRole } from "@/hooks/use-role";
import { apiGet } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ProductCard } from "./product-card";

export function ProductGrid({
  items,
  loading,
  error,
  wide = false,
}: {
  items: ProductSummary[];
  loading: boolean;
  error: string | null;
  wide?: boolean;
}) {
  const { role } = useRole();
  const [ownedIds, setOwnedIds] = useState<Set<string>>(new Set());
  const columns = cn("grid gap-5 sm:grid-cols-2 lg:grid-cols-3", wide && "xl:grid-cols-4");

  useEffect(() => {
    if (role !== "buyer") return;
    let active = true;
    apiGet<{ productIds: string[] }>("/api/me/owned-products")
      .then((result) => {
        if (active) setOwnedIds(new Set(result.productIds));
      })
      .catch(() => {
        if (active) setOwnedIds(new Set());
      });
    return () => {
      active = false;
    };
  }, [role, items]);

  if (loading) {
    return (
      <div className={columns} aria-busy="true" aria-label="Loading products">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="overflow-hidden rounded-xl border border-white/10 bg-ink-900">
            <Skeleton className="h-44 rounded-none" />
            <div className="space-y-3 p-4">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) return <ErrorPanel message={error} />;

  if (items.length === 0) {
    return (
      <EmptyPanel
        title="No products yet"
        description="Once verified sellers publish products, they will appear here."
      />
    );
  }

  return (
    <div className={columns}>
      {items.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          isOwned={role === "buyer" && ownedIds.has(product.id)}
        />
      ))}
    </div>
  );
}
