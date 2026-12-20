import type { Metadata } from "next";
import { asSort, ProductsExplorer } from "@/components/products/products-explorer";

export const metadata: Metadata = {
  title: "Explore products — PixelMart",
  description: "Browse approved digital products from verified PixelMart sellers.",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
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
        sort: asSort(first(params.sort)),
        minPrice: first(params.minPrice) ?? "",
        maxPrice: first(params.maxPrice) ?? "",
        page: Number(first(params.page) ?? "1") || 1,
      }}
    />
  );
}
