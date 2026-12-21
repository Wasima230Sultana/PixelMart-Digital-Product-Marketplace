import type { Metadata } from "next";
import { ProductForm } from "@/components/seller/product-form";

export const metadata: Metadata = { title: "New product — PixelMart" };

export default function NewProductPage(): React.JSX.Element {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <ProductForm />
    </div>
  );
}
