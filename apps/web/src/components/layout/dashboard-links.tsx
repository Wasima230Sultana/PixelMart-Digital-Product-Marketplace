"use client";

import Link from "next/link";
import { useRole } from "@/hooks/use-role";

/** Role-aware shortcuts; the API remains the real authority. */
export function DashboardLinks() {
  const { role } = useRole();
  if (!role) return null;

  if (role === "seller") {
    return (
      <Link href="/seller/products" className="hidden hover:text-white md:inline">
        Studio
      </Link>
    );
  }
  if (role === "admin") {
    return (
      <Link href="/admin/products" className="hidden hover:text-white md:inline">
        Admin
      </Link>
    );
  }
  return (
    <>
      <Link href="/orders" className="hidden hover:text-white md:inline">
        Purchases
      </Link>
      <Link href="/apply" className="hidden hover:text-white md:inline">
        Sell
      </Link>
    </>
  );
}
