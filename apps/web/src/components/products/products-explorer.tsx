"use client";

import { useEffect, useState } from "react";
import type { CategorySummary, ProductListResponse } from "@pixelmart/shared";
import {
  FILE_TYPE_FILTERS,
  SORT_OPTIONS,
  type FileTypeFilter,
  type SortOption,
} from "@/lib/catalog";
import { Search, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionHeader } from "@/components/ui/section-header";
import { usePublicData } from "@/hooks/use-public-data";
import { queryString } from "@/lib/public-api";
import { FilterInput, FilterSelect } from "./filter-field";
import { ProductGrid } from "./product-grid";

const SORT_LABELS: Record<SortOption, string> = {
  newest: "Newest first",
  price_asc: "Price: low to high",
  price_desc: "Price: high to low",
  rating: "Top rated",
  bestseller: "Bestselling",
};

const FILE_TYPE_LABELS: Record<FileTypeFilter, string> = {
  zip: "ZIP archives",
  pdf: "PDF documents",
  epub: "E-books",
  text: "Plain text",
  other: "Other files",
};

export interface ExplorerFilters {
  q: string;
  category: string;
  sort: SortOption;
  minPrice: string;
  maxPrice: string;
  minRating: string;
  fileType: FileTypeFilter | "";
  tags: string;
  page: number;
}

export function asSort(value: string | undefined): SortOption {
  return SORT_OPTIONS.find((option) => option === value) ?? "newest";
}

export function ProductsExplorer({ initial }: { initial: ExplorerFilters }) {
  const [filters, setFilters] = useState<ExplorerFilters>(initial);
  const [searchDraft, setSearchDraft] = useState(initial.q);
  const [priceDraft, setPriceDraft] = useState({
    minPrice: initial.minPrice,
    maxPrice: initial.maxPrice,
    tags: initial.tags,
  });

  const { data: categories } = usePublicData<CategorySummary[]>("/api/categories");

  // One source of truth keeps the API request and the browser URL in sync.
  const query = queryString({
    q: filters.q || undefined,
    category: filters.category || undefined,
    sort: filters.sort === "newest" ? undefined : filters.sort,
    minPrice: filters.minPrice ? Number(filters.minPrice) : undefined,
    maxPrice: filters.maxPrice ? Number(filters.maxPrice) : undefined,
    minRating: filters.minRating ? Number(filters.minRating) : undefined,
    fileType: filters.fileType || undefined,
    tags: filters.tags || undefined,
    page: filters.page > 1 ? filters.page : undefined,
  });
  const { data, error, loading } = usePublicData<ProductListResponse>(`/api/products${query}`);

  useEffect(() => {
    window.history.replaceState(null, "", `/products${query}`);
  }, [query]);

  function update(patch: Partial<ExplorerFilters>): void {
    setFilters((current) => ({ ...current, page: 1, ...patch }));
  }

  function reset(): void {
    setSearchDraft("");
    setPriceDraft({ minPrice: "", maxPrice: "", tags: "" });
    setFilters({
      q: "",
      category: "",
      sort: "newest",
      minPrice: "",
      maxPrice: "",
      minRating: "",
      fileType: "",
      tags: "",
      page: 1,
    });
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
          <FilterSelect
            label="Category"
            value={filters.category}
            onChange={(category) => update({ category })}
            className="sm:w-52"
            options={[
              { value: "", label: "All categories" },
              ...(categories ?? []).map((category) => ({
                value: category.slug,
                label: category.name,
              })),
            ]}
          />
          <FilterSelect
            label="Sort"
            value={filters.sort}
            onChange={(sort) => update({ sort })}
            className="sm:w-52"
            options={SORT_OPTIONS.map((option) => ({ value: option, label: SORT_LABELS[option] }))}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-end gap-3">
          <FilterSelect
            label="Rating"
            value={filters.minRating}
            onChange={(minRating) => update({ minRating })}
            className="w-32"
            options={[
              { value: "", label: "Any rating" },
              ...[5, 4, 3, 2, 1].map((rating) => ({
                value: String(rating),
                label: `${rating}★ and up`,
              })),
            ]}
          />
          <FilterSelect
            label="File type"
            value={filters.fileType}
            onChange={(fileType) => update({ fileType })}
            className="w-40"
            options={[
              { value: "", label: "All files" },
              ...FILE_TYPE_FILTERS.map((type) => ({
                value: type,
                label: FILE_TYPE_LABELS[type],
              })),
            ]}
          />
          <FilterInput
            label="Min cents"
            className="w-28"
            placeholder="0"
            value={priceDraft.minPrice}
            onChange={(minPrice) => setPriceDraft((current) => ({ ...current, minPrice }))}
          />
          <FilterInput
            label="Max cents"
            className="w-28"
            placeholder="Any"
            value={priceDraft.maxPrice}
            onChange={(maxPrice) => setPriceDraft((current) => ({ ...current, maxPrice }))}
          />
          <FilterInput
            label="Tags (comma separated)"
            className="min-w-48 flex-1"
            placeholder="react, template"
            value={priceDraft.tags}
            onChange={(tags) => setPriceDraft((current) => ({ ...current, tags }))}
          />
          <Button variant="outline" onClick={() => update(priceDraft)}>
            <SlidersHorizontal className="h-4 w-4" />
            Apply filters
          </Button>
          <Button variant="ghost" onClick={reset}>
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
