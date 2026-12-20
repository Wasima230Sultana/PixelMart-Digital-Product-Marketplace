"use client";

import { useEffect, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import type { CategorySummary, ProductListResponse } from "@pixelmart/shared";
import { SORT_OPTIONS, type SortOption } from "@/lib/catalog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionHeader } from "@/components/ui/section-header";
import { Select } from "@/components/ui/select";
import { usePublicData } from "@/hooks/use-public-data";
import { queryString } from "@/lib/public-api";
import { ProductGrid } from "./product-grid";

const SORT_LABELS: Record<SortOption, string> = {
  newest: "Newest first",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  rating: "Top rated",
  bestseller: "Bestselling",
};

export interface ExplorerFilters {
  q: string;
  category: string;
  sort: SortOption;
  minPrice: string;
  maxPrice: string;
  page: number;
}

export function asSort(value: string | undefined): SortOption {
  return SORT_OPTIONS.find((option) => option === value) ?? "newest";
}

export function ProductsExplorer({ initial }: { initial: ExplorerFilters }) {
  const [filters, setFilters] = useState<ExplorerFilters>(initial);
  const [searchDraft, setSearchDraft] = useState(initial.q);
  const [minDraft, setMinDraft] = useState(initial.minPrice);
  const [maxDraft, setMaxDraft] = useState(initial.maxPrice);

  const { data: categories } = usePublicData<CategorySummary[]>("/api/categories");

  const path = `/api/products${queryString({
    q: filters.q,
    category: filters.category,
    sort: filters.sort === "newest" ? undefined : filters.sort,
    minPrice: filters.minPrice ? Number(filters.minPrice) : undefined,
    maxPrice: filters.maxPrice ? Number(filters.maxPrice) : undefined,
    page: filters.page > 1 ? filters.page : undefined,
  })}`;
  const { data, error, loading } = usePublicData<ProductListResponse>(path);

  const webQuery = queryString({
    q: filters.q,
    category: filters.category,
    sort: filters.sort === "newest" ? undefined : filters.sort,
    minPrice: filters.minPrice ? Number(filters.minPrice) : undefined,
    maxPrice: filters.maxPrice ? Number(filters.maxPrice) : undefined,
    page: filters.page > 1 ? filters.page : undefined,
  });

  useEffect(() => {
    window.history.replaceState(null, "", `/products${webQuery}`);
  }, [webQuery]);

  function update(patch: Partial<ExplorerFilters>): void {
    setFilters((current) => ({ ...current, page: 1, ...patch }));
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
      <SectionHeader
        eyebrow="Catalog"
        title="Explore products"
        description="Browse real, approved digital products from verified sellers."
      />

      <div className="mb-8 rounded-xl border border-white/10 bg-ink-900/60 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row">
          <form
            className="relative flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              update({ q: searchDraft.trim() });
            }}
          >
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
            <Input
              aria-label="Search products"
              placeholder="Search products…"
              className="pl-10"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />
          </form>
          <Select
            aria-label="Category"
            value={filters.category}
            onChange={(event) => update({ category: event.target.value })}
            className="sm:w-52"
          >
            <option value="">All categories</option>
            {(categories ?? []).map((category) => (
              <option key={category.id} value={category.slug}>
                {category.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Sort products"
            value={filters.sort}
            onChange={(event) => update({ sort: asSort(event.target.value) })}
            className="sm:w-52"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {SORT_LABELS[option]}
              </option>
            ))}
          </Select>
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="w-28 space-y-1">
            <label htmlFor="min-price" className="text-xs text-slate-500">
              Min cents
            </label>
            <Input
              id="min-price"
              inputMode="numeric"
              placeholder="0"
              value={minDraft}
              onChange={(event) => setMinDraft(event.target.value)}
            />
          </div>
          <div className="w-28 space-y-1">
            <label htmlFor="max-price" className="text-xs text-slate-500">
              Max cents
            </label>
            <Input
              id="max-price"
              inputMode="numeric"
              placeholder="Any"
              value={maxDraft}
              onChange={(event) => setMaxDraft(event.target.value)}
            />
          </div>
          <Button
            variant="outline"
            onClick={() => update({ minPrice: minDraft, maxPrice: maxDraft })}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Apply prices
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setSearchDraft("");
              setMinDraft("");
              setMaxDraft("");
              setFilters({
                q: "",
                category: "",
                sort: "newest",
                minPrice: "",
                maxPrice: "",
                page: 1,
              });
            }}
          >
            Clear filters
          </Button>
        </div>
      </div>

      <div className="mb-5 text-sm text-slate-400">
        {loading ? "Loading products…" : `${data?.total ?? 0} products found`}
      </div>

      <ProductGrid items={data?.items ?? []} loading={loading} error={error} wide />

      {!loading && !error && (data?.totalPages ?? 1) > 1 && (
        <div className="mt-8 flex items-center justify-center gap-4">
          <Button
            variant="outline"
            disabled={filters.page <= 1}
            onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
          >
            Previous
          </Button>
          <span className="text-sm text-slate-400">
            Page {filters.page} of {data?.totalPages ?? 1}
          </span>
          <Button
            variant="outline"
            disabled={filters.page >= (data?.totalPages ?? 1)}
            onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
          >
            Next
          </Button>
        </div>
      )}
    </main>
  );
}
