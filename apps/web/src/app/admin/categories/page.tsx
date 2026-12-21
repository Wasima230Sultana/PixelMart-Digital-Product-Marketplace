import type { Metadata } from "next";
import { CategoryManager } from "@/components/admin/category-manager";

export const metadata: Metadata = { title: "Manage categories — PixelMart" };

export default function AdminCategoriesPage(): React.JSX.Element {
  return <CategoryManager />;
}
