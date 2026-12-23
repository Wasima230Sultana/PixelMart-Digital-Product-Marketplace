"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

/** Public product snapshot stored locally; prices are always recomputed on the server. */
export interface CartItem {
  id: string;
  slug: string;
  title: string;
  price: number;
  currency: string;
  coverImageUrl?: string;
  sellerName: string;
}

export const MAX_CART_ITEMS = 20;

interface CartContextValue {
  items: CartItem[];
  count: number;
  subtotal: number;
  hydrated: boolean;
  hasItem: (id: string) => boolean;
  addItem: (item: CartItem) => void;
  removeItem: (id: string) => void;
  clear: () => void;
}

const STORAGE_KEY = "pixelmart.cart.v1";
const CartContext = createContext<CartContextValue | null>(null);

function readStoredItems(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is CartItem =>
          typeof item === "object" &&
          item !== null &&
          typeof (item as CartItem).id === "string" &&
          typeof (item as CartItem).price === "number",
      )
      .slice(0, MAX_CART_ITEMS);
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Hydrate after the first paint so SSR and client markup match.
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setItems(readStoredItems());
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Storage can be unavailable in private browsing; the cart still works in memory.
    }
  }, [hydrated, items]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: items.length,
      subtotal: items.reduce((sum, item) => sum + item.price, 0),
      hydrated,
      hasItem: (id) => items.some((item) => item.id === id),
      addItem: (item) =>
        setItems((current) =>
          current.some((existing) => existing.id === item.id) || current.length >= MAX_CART_ITEMS
            ? current
            : [...current, item],
        ),
      removeItem: (id) => setItems((current) => current.filter((item) => item.id !== id)),
      clear: () => setItems([]),
    }),
    [hydrated, items],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider");
  return value;
}
