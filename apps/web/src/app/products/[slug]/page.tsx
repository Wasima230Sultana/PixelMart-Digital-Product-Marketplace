import type { Metadata } from "next";
import { ProductDetailView } from "@/components/products/product-detail-view";

export const metadata: Metadata = {
  title: "Product details — PixelMart",
  description: "Details, verified reviews and secure purchase information.",
};

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<React.JSX.Element> {
  const { slug } = await params;
  return <ProductDetailView slug={slug} />;
}
