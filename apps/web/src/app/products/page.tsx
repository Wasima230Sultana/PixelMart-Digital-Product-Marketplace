import type { Metadata } from "next";
import {
  FILE_TYPE_FILTERS,
  SORT_OPTIONS,
  type FileTypeFilter,
  type SortOption,
} from "@/lib/catalog";
import { ProductsExplorer } from "@/components/products/products-explorer";

export const metadata: Metadata = {
  title: "Explore products — PixelMart",
  description: "Browse approved digital products from verified PixelMart sellers.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function parseSort(value: string | undefined): SortOption {
  return SORT_OPTIONS.find((option) => option === value) ?? "newest";
}

function parseFileType(value: string | undefined): FileTypeFilter | "" {
  return FILE_TYPE_FILTERS.find((type) => type === value) ?? "";
}

function nonNegativeInt(value: string | string[] | undefined): string {
  const raw = first(value);
  return raw && /^\d+$/.test(raw) ? raw : "";
}

function rating(value: string | string[] | undefined): string {
  const raw = nonNegativeInt(value);
  const parsed = Number(raw);
  return raw && parsed >= 1 && parsed <= 5 ? raw : "";
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<React.JSX.Element> {
  const params = await searchParams;

  return (
    <ProductsExplorer
      initial={{
        q: first(params.q) ?? "",
        category: first(params.category) ?? "",
        sort: parseSort(first(params.sort)),
        minPrice: nonNegativeInt(params.minPrice),
        maxPrice: nonNegativeInt(params.maxPrice),
        minRating: rating(params.minRating),
        fileType: parseFileType(first(params.fileType)),
        tags: first(params.tags) ?? "",
        page: Math.max(1, Number(first(params.page) ?? "1") || 1),
      }}
    />
  );
}
