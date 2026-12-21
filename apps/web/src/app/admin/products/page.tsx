import type { Metadata } from "next";
import { ProductReview } from "@/components/admin/product-review";

export const metadata: Metadata = { title: "Moderate products — PixelMart" };

export default function AdminProductsPage(): React.JSX.Element {
  return <ProductReview />;
}
