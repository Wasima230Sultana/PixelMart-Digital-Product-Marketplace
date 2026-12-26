"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useRole } from "@/hooks/use-role";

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
  authorized: boolean;
  hasItem: (id: string) => boolean;
  addItem: (item: CartItem) => void;
  removeItem: (id: string) => void;
  clear: () => void;
}

const STORAGE_KEY = "pixelmart.cart.v1";
const EMPTY_CART_ITEMS: CartItem[] = [];
const CartContext = createContext<CartContextValue | null>(null);

function storageKey(userId: string): string {
  return `${STORAGE_KEY}.${userId}`;
}

function readStoredItems(key: string): CartItem[] {
  try {
    const raw = window.localStorage.getItem(key);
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
  const { role, userId, loading: authorizationLoading } = useRole();
  const [cart, setCart] = useState<{ ownerId: string | null; items: CartItem[] }>({
    ownerId: null,
    items: [],
  });
  const authorized = !authorizationLoading && role === "buyer" && Boolean(userId);
  const cartMatchesUser = authorized && cart.ownerId === userId;
  const items = cartMatchesUser ? cart.items : EMPTY_CART_ITEMS;
  const hydrated = !authorizationLoading && (!authorized || cartMatchesUser);

  useEffect(() => {
    if (authorizationLoading || !authorized || !userId) return;

    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // The legacy shared cart is never restored for a signed-in user.
      }
      setCart({
        ownerId: userId,
        items: readStoredItems(storageKey(userId)),
      });
    });
    return () => {
      active = false;
    };
  }, [authorizationLoading, authorized, userId]);

  useEffect(() => {
    if (!hydrated || !authorized || !userId || cart.ownerId !== userId) return;
    try {
      window.localStorage.setItem(storageKey(userId), JSON.stringify(cart.items));
    } catch {
      // Storage can be unavailable in private browsing; the cart still works in memory.
    }
  }, [authorized, cart, hydrated, userId]);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: items.length,
      subtotal: items.reduce((sum, item) => sum + item.price, 0),
      hydrated,
      authorized,
      hasItem: (id) => items.some((item) => item.id === id),
      addItem: (item) => {
        if (!authorized || !hydrated || !userId) return;
        setCart((current) => {
          const currentItems = current.ownerId === userId ? current.items : [];
          if (
            currentItems.some((existing) => existing.id === item.id) ||
            currentItems.length >= MAX_CART_ITEMS
          ) {
            return current;
          }
          return { ownerId: userId, items: [...currentItems, item] };
        });
      },
      removeItem: (id) => {
        if (!authorized || !hydrated || !userId) return;
        setCart((current) =>
          current.ownerId === userId
            ? { ownerId: userId, items: current.items.filter((item) => item.id !== id) }
            : current,
        );
      },
      clear: () => {
        if (!authorized || !hydrated || !userId) return;
        setCart({ ownerId: userId, items: [] });
      },
    }),
    [authorized, hydrated, items, userId],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider");
  return value;
}
