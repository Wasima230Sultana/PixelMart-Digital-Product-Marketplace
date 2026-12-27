"use client";

import Link from "next/link";
import { Boxes, LayoutTemplate, Palette, Terminal } from "lucide-react";
import type { CategorySummary } from "@pixelmart/shared";
import { SectionHeader } from "@/components/ui/section-header";
import { EmptyPanel, ErrorPanel } from "@/components/ui/state-panel";
import { Skeleton } from "@/components/ui/skeleton";
import { usePublicData } from "@/hooks/use-public-data";

const ICONS = [LayoutTemplate, Terminal, Palette, Boxes];

export function CategoriesSection() {
  const { data, error, loading } = usePublicData<CategorySummary[]>("/api/categories");

  return (
    <section id="categories" className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      <SectionHeader
        eyebrow="Browse by category"
        title="Find your next tool"
        description="Explore collections created and curated by verified sellers."
      />

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
      ) : error ? (
        <ErrorPanel message={error} />
      ) : !data?.length ? (
        <EmptyPanel
          title="No categories yet"
          description="Categories appear once an admin creates them."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.map((category, index) => {
            const Icon = ICONS[index % ICONS.length] ?? Boxes;
            return (
              <Link
                key={category.id}
                href={`/products?category=${encodeURIComponent(category.slug)}`}
                className="group rounded-xl border border-white/10 bg-ink-900 p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-400/40"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-400/10 text-brand-400">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-medium text-white group-hover:text-brand-300">
                  {category.name}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                  {category.description ?? "Browse digital products in this collection."}
                </p>
                <p className="mt-3 text-xs text-brand-400">
                  {category.productCount} {category.productCount === 1 ? "product" : "products"}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
