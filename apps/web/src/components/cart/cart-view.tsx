"use client";

import Link from "next/link";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyPanel, LoadingPanel } from "@/components/ui/state-panel";
import { useCart } from "@/lib/cart";
import { formatUsd } from "@/lib/catalog";
import { CartItems } from "./cart-items";
import { CheckoutPanel } from "./checkout-panel";

/** Shared cart/checkout layout; `mode` switches between review and payment. */
export function CartView({ mode }: { mode: "cart" | "checkout" }) {
  const { items, subtotal, hydrated, removeItem, clear } = useCart();

  if (!hydrated) return <LoadingPanel label="Loading your cart…" />;

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-brand-400">
            {mode === "cart" ? "Your cart" : "Secure checkout"}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">
            {mode === "cart" ? "Review your cart" : "Complete your purchase"}
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            {mode === "cart"
              ? "Digital products are delivered privately right after payment."
              : "Every price is recalculated and verified by the server before charging."}
          </p>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href="/products">
            <ArrowLeft className="h-4 w-4" />
            Continue exploring
          </Link>
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyPanel
          title="Your cart is empty"
          description="Add a digital product from the catalog to get started."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
          <div className="space-y-4">
            <CartItems items={items} onRemove={removeItem} />
            <div className="flex items-center justify-between text-sm text-slate-500">
              <span>
                {items.length} {items.length === 1 ? "item" : "items"} in cart
              </span>
              <button type="button" onClick={clear} className="hover:text-red-300">
                Clear cart
              </button>
            </div>
          </div>

          {mode === "cart" ? (
            <div className="h-fit rounded-xl border border-white/10 bg-ink-900/70 p-5 sm:p-6">
              <h2 className="text-lg font-semibold text-white">Subtotal</h2>
              <p className="mt-4 text-3xl font-semibold text-brand-400">{formatUsd(subtotal)}</p>
              <p className="mt-2 text-xs text-slate-500">
                Final total is verified on the server at checkout.
              </p>
              <Button asChild className="mt-5 w-full" size="lg">
                <Link href="/checkout">
                  <ShoppingBag className="h-4 w-4" />
                  Proceed to checkout
                </Link>
              </Button>
            </div>
          ) : (
            <CheckoutPanel
              productIds={items.map((item) => item.id)}
              summary={items.map((item) => ({
                id: item.id,
                title: item.title,
                price: item.price,
              }))}
            />
          )}
        </div>
      )}
    </main>
  );
}
