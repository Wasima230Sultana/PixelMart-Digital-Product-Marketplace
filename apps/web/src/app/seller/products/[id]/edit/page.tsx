import type { Metadata } from "next";
import { ProductForm } from "@/components/seller/product-form";

export const metadata: Metadata = { title: "Edit product — PixelMart" };

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<React.JSX.Element> {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <ProductForm productId={id} />
    </div>
  );
}
