"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/lib/cart";

export function CartLink() {
  const { count, hydrated, authorized } = useCart();

  if (!hydrated || !authorized) return null;

  return (
    <Link
      href="/cart"
      aria-label={`Cart${count > 0 ? `, ${count} items` : ""}`}
      className="relative inline-flex items-center gap-1.5 hover:text-white"
    >
      <ShoppingCart className="h-4 w-4" />
      <span className="hidden sm:inline">Cart</span>
      {count > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[11px] font-semibold text-ink-950">
          {count}
        </span>
      )}
    </Link>
  );
}
