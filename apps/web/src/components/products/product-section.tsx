"use client";

import type { HighlightsResponse } from "@pixelmart/shared";
import { SectionHeader } from "@/components/ui/section-header";
import { usePublicData } from "@/hooks/use-public-data";
import { ProductGrid } from "./product-grid";

/** Featured and trending share one fetch and one reusable section shell. */
export function ProductSection({
  kind,
  eyebrow,
  title,
  description,
  href,
  linkLabel,
}: {
  kind: "featured" | "trending";
  eyebrow: string;
  title: string;
  description: string;
  href: string;
  linkLabel?: string;
}) {
  const { data, error, loading } = usePublicData<HighlightsResponse>("/api/products/highlights");

  if (!loading && !error && kind === "trending" && data?.trending.length === 0) {
    return null;
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      <SectionHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        href={href}
        linkLabel={linkLabel}
      />
      <ProductGrid items={data?.[kind] ?? []} loading={loading} error={error} />
    </section>
  );
}
