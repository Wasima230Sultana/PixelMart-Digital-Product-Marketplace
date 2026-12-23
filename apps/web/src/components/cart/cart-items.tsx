"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import type { CartItem } from "@/lib/cart";
import { formatUsd } from "@/lib/catalog";
import { Button } from "@/components/ui/button";

export function CartItems({
  items,
  onRemove,
  disabled = false,
}: {
  items: CartItem[];
  onRemove: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <ul className="divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-ink-900">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-4 p-4">
          <Link
            href={`/products/${item.slug}`}
            className="h-16 w-20 shrink-0 rounded-lg border border-white/10 bg-gradient-to-br from-ink-800 via-indigo-950 to-ink-900 bg-cover bg-center"
            style={
              item.coverImageUrl ? { backgroundImage: `url(${item.coverImageUrl})` } : undefined
            }
            aria-label={item.title}
          />
          <div className="min-w-0 flex-1">
            <Link
              href={`/products/${item.slug}`}
              className="line-clamp-1 text-sm font-medium text-white hover:text-brand-300"
            >
              {item.title}
            </Link>
            <p className="mt-1 text-xs text-slate-500">{item.sellerName} · Digital download</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-semibold text-brand-400">{formatUsd(item.price)}</p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-1 text-slate-400 hover:text-red-300"
              disabled={disabled}
              onClick={() => onRemove(item.id)}
              aria-label={`Remove ${item.title}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}
