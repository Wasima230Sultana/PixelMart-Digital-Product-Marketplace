import type { Metadata } from "next";
import { ProductManager } from "@/components/seller/product-manager";

export const metadata: Metadata = { title: "My products — PixelMart" };

export default function SellerProductsPage(): React.JSX.Element {
  return <ProductManager />;
}
