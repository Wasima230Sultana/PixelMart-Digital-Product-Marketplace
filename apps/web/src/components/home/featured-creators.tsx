"use client";

import Image from "next/image";
import type { CreatorSummary } from "@pixelmart/shared";
import { Rating } from "@/components/ui/rating";
import { SectionHeader } from "@/components/ui/section-header";
import { EmptyPanel, ErrorPanel } from "@/components/ui/state-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { usePublicData } from "@/hooks/use-public-data";

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function FeaturedCreators() {
  const { data, error, loading } = usePublicData<CreatorSummary[]>("/api/creators");

  return (
    <section id="creators" className="border-y border-white/10 bg-ink-900/40">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <SectionHeader
          eyebrow="Featured creators"
          title="Meet the makers"
          description="Every seller is reviewed before their products become public."
          href="/products"
          linkLabel="Explore their work"
        />

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-40" />
            ))}
          </div>
        ) : error ? (
          <ErrorPanel message={error} />
        ) : !data?.length ? (
          <EmptyPanel title="No creators yet" description="Approved sellers will appear here." />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((creator) => (
              <article
                key={creator.id}
                className="rounded-xl border border-white/10 bg-ink-900 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-400/30"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-brand-400 to-indigo-400 text-sm font-bold text-ink-950">
                    {creator.avatarUrl ? (
                      <Image
                        src={creator.avatarUrl}
                        alt={`${creator.name}'s profile`}
                        width={44}
                        height={44}
                        unoptimized
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initialsOf(creator.name)
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="truncate font-medium text-white">{creator.name}</h3>
                    <p className="truncate text-xs text-slate-400">{creator.storeName}</p>
                  </div>
                </div>
                <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-slate-400">
                  {creator.description ?? "Verified seller on PixelMart."}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3">
                  <Rating value={creator.averageRating} />
                  <span className="text-xs text-slate-500">
                    {creator.productCount} published{" "}
                    {creator.productCount === 1 ? "product" : "products"}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
