import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import type { ProductSummary } from "@pixelmart/shared";
import { formatUsd } from "@/lib/catalog";
import { AddToCartButton } from "@/components/cart/add-to-cart-button";
import { Badge } from "@/components/ui/badge";
import { Rating } from "@/components/ui/rating";

/** Reusable catalog card used on the homepage and the Explore page. */
export function ProductCard({
  product,
  isOwned = false,
}: {
  product: ProductSummary;
  isOwned?: boolean;
}) {
  return (
    <div className="group relative overflow-hidden rounded-xl border border-white/10 bg-ink-900 transition-all duration-200 hover:-translate-y-1 hover:border-brand-400/40 hover:shadow-xl hover:shadow-brand-500/10">
      <Link href={`/products/${product.slug}`} className="block">
        <div
          className="relative h-44 overflow-hidden bg-gradient-to-br from-ink-800 via-indigo-950 to-ink-900"
          style={
            product.coverImageUrl
              ? {
                  backgroundImage: `url(${product.coverImageUrl})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : undefined
          }
        >
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 to-transparent" />
          <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-ink-950/70 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur">
            {product.seller.storeName}
          </span>
        </div>

        <div className="space-y-3 p-4 pb-14">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 font-medium leading-snug text-white group-hover:text-brand-300">
              {product.title}
            </h3>
            <span className="whitespace-nowrap text-sm font-semibold text-brand-400">
              {formatUsd(product.price)}
            </span>
          </div>
          <p className="line-clamp-2 text-xs leading-relaxed text-slate-400">
            {product.shortDescription}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {product.tags.slice(0, 3).map((tag) => (
              <Badge key={tag} variant="neutral" className="px-2 py-0 text-[10px]">
                {tag}
              </Badge>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-white/5 pt-3">
            <Rating value={product.averageRating} count={product.reviewCount} />
            <span className="text-xs text-slate-500">{product.salesCount} sales</span>
          </div>
        </div>
      </Link>

      <div className="absolute bottom-3 right-4">
        {isOwned ? (
          <Badge variant="success">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Owned
          </Badge>
        ) : (
          <AddToCartButton
            product={{
              id: product.id,
              slug: product.slug,
              title: product.title,
              price: product.price,
              currency: product.currency,
              coverImageUrl: product.coverImageUrl,
              sellerName: product.seller.storeName,
            }}
          />
        )}
      </div>
    </div>
  );
}
