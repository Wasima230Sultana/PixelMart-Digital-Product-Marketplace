"use client";

import Link from "next/link";
import { Quote } from "lucide-react";
import type { ReviewSummary } from "@pixelmart/shared";
import { Rating } from "@/components/ui/rating";
import { SectionHeader } from "@/components/ui/section-header";
import { EmptyPanel, ErrorPanel } from "@/components/ui/state-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { usePublicData } from "@/hooks/use-public-data";

export function ReviewsSection() {
  const { data, error, loading } = usePublicData<ReviewSummary[]>("/api/reviews");

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      <SectionHeader
        eyebrow="Community reviews"
        title="Verified buyers, honest feedback"
        description="Only reviews tied to a paid order are shown publicly."
      />

      {loading ? (
        <div className="grid gap-5 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-48" />
          ))}
        </div>
      ) : error ? (
        <ErrorPanel message={error} />
      ) : !data?.length ? (
        <EmptyPanel title="No reviews yet" description="Reviews appear after verified purchases." />
      ) : (
        <div className="grid gap-5 md:grid-cols-3">
          {data.slice(0, 6).map((review) => (
            <article
              key={review.id}
              className="flex flex-col rounded-xl border border-white/10 bg-ink-900 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-400/30"
            >
              <Quote className="h-5 w-5 text-brand-400/60" />
              <p className="mt-3 line-clamp-4 flex-1 text-sm leading-relaxed text-slate-300">
                {review.body}
              </p>
              <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-white">{review.buyerName}</p>
                  {review.productSlug ? (
                    <Link
                      href={`/products/${review.productSlug}`}
                      className="block truncate text-xs text-brand-400 hover:underline"
                    >
                      {review.productTitle ?? "View product"}
                    </Link>
                  ) : (
                    <p className="truncate text-xs text-brand-400">
                      {review.productTitle ?? "Product unavailable"}
                    </p>
                  )}
                </div>
                <Rating value={review.rating} />
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
