"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import type { OwnReviewSummary, ProductDetail } from "@pixelmart/shared";
import { RecommendationsSection } from "@/components/ai/recommendations-section";
import { formatUsd } from "@/lib/catalog";
import { AddToCartButtonFull } from "@/components/cart/add-to-cart-button";
import { useRole } from "@/hooks/use-role";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Rating } from "@/components/ui/rating";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorPanel } from "@/components/ui/state-panel";
import { usePublicData } from "@/hooks/use-public-data";
import { downloadPurchasedProduct, orderApi, redirectToStripeCheckout } from "@/lib/orders-api";
import type { CartItem } from "@/lib/cart";
import { ReviewForm } from "./review-form";

export function ProductDetailView({ slug }: { slug: string }) {
  const { data, error, loading } = usePublicData<ProductDetail>(
    `/api/products/${encodeURIComponent(slug)}`,
  );
  const { role, loading: roleLoading, signedIn } = useRole();
  const [actionError, setActionError] = useState<string | null>(null);
  const [authorizationRequired, setAuthorizationRequired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [myReviewState, setMyReviewState] = useState<OwnReviewSummary | null | undefined>(
    undefined,
  );

  const cartItem = (product: ProductDetail): CartItem => ({
    id: product.id,
    slug: product.slug,
    title: product.title,
    price: product.price,
    currency: product.currency,
    coverImageUrl: product.coverImageUrl,
    sellerName: product.seller.storeName,
  });

  async function buyNow(product: ProductDetail): Promise<void> {
    setActionError(null);
    setAuthorizationRequired(false);
    if (role !== "buyer") {
      if (signedIn) {
        setActionError("Only active buyer accounts can purchase this product.");
      } else {
        setAuthorizationRequired(true);
      }
      return;
    }

    setBusy(true);
    try {
      const checkout = await orderApi.checkout([product.id]);
      await redirectToStripeCheckout(checkout);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not start checkout");
    } finally {
      setBusy(false);
    }
  }

  async function download(product: ProductDetail): Promise<void> {
    setBusy(true);
    setActionError(null);
    try {
      await downloadPurchasedProduct(product.id);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not prepare the download");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-8 lg:grid-cols-2">
          <Skeleton className="h-96 rounded-xl" />
          <div className="space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-12 w-40" />
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-12">
        <ErrorPanel message={error} />
        <div className="mt-6 text-center">
          <Button asChild variant="outline">
            <Link href="/products">
              <ArrowLeft className="h-4 w-4" />
              Back to products
            </Link>
          </Button>
        </div>
      </main>
    );
  }

  if (!data) return null;

  const myReview = myReviewState === undefined ? (data.myReview ?? null) : myReviewState;
  const originalReviewVisible = data.myReview?.status === "visible";
  const currentReviewVisible = myReview?.status === "visible";
  const reviewCount = Math.max(
    0,
    data.reviewCount + Number(currentReviewVisible) - Number(originalReviewVisible),
  );
  const reviewRatingTotal =
    data.averageRating * data.reviewCount -
    (originalReviewVisible ? (data.myReview?.rating ?? 0) : 0) +
    (currentReviewVisible ? (myReview?.rating ?? 0) : 0);
  const averageRating =
    reviewCount > 0 ? Math.round((reviewRatingTotal / reviewCount) * 10) / 10 : 0;
  const visibleReviews = new Map(
    data.reviews
      .filter((review) => review.id !== data.myReview?.id)
      .map((review) => [review.id, review]),
  );
  if (myReview?.status === "visible") visibleReviews.set(myReview.id, myReview);
  const reviews = [...visibleReviews.values()].sort(
    (first, second) => Date.parse(second.createdAt) - Date.parse(first.createdAt),
  );
  const loginHref = `/login?next=${encodeURIComponent(`/products/${encodeURIComponent(data.slug)}`)}`;

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <nav className="mb-6 flex items-center gap-2 text-xs text-slate-500">
        <Link href="/" className="hover:text-white">
          Home
        </Link>
        <span>/</span>
        <Link href="/products" className="hover:text-white">
          Explore
        </Link>
        <span>/</span>
        <span className="truncate text-slate-300">{data.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <div>
          <div
            className="relative flex h-72 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-ink-800 via-indigo-950 to-ink-900 sm:h-96"
            style={
              data.coverImageUrl
                ? {
                    backgroundImage: `url(${data.coverImageUrl})`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                  }
                : undefined
            }
          >
            <div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 to-transparent" />
            <span className="relative rounded-full border border-white/20 bg-ink-950/60 px-4 py-2 text-sm text-slate-200 backdrop-blur">
              {data.seller.storeName}
            </span>
          </div>
          {data.galleryImageUrls.length > 0 && (
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {data.galleryImageUrls.map((url) => (
                <div
                  key={url}
                  className="h-20 w-28 shrink-0 rounded-lg border border-white/10 bg-cover bg-center"
                  style={{ backgroundImage: `url(${url})` }}
                />
              ))}
            </div>
          )}
        </div>

        <div>
          <Badge variant="brand" className="mb-3">
            <ShieldCheck className="h-3.5 w-3.5" />
            {data.categoryName}
          </Badge>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {data.title}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-slate-300">{data.shortDescription}</p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Rating value={averageRating} count={reviewCount} />
            <span className="text-xs text-slate-500">{data.salesCount} purchases</span>
          </div>
          <div className="mt-5 flex flex-wrap gap-1.5">
            {data.tags.map((tag) => (
              <Badge key={tag} variant="neutral">
                {tag}
              </Badge>
            ))}
          </div>

          <div className="mt-7 rounded-xl border border-white/10 bg-ink-900/70 p-5">
            <p className="text-xs uppercase tracking-wide text-slate-500">Price</p>
            <p className="mt-1 text-3xl font-semibold text-brand-400">{formatUsd(data.price)}</p>
            {data.isOwned ? (
              <div className="mt-4 space-y-2">
                <Button variant="outline" className="w-full" size="lg" disabled>
                  <CheckCircle2 className="h-4 w-4" />
                  Already purchased
                </Button>
                <Button className="w-full" size="lg" disabled={busy} onClick={() => download(data)}>
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  Download file
                </Button>
              </div>
            ) : (
              <div className="mt-4 space-y-2">
                <Button
                  className="w-full"
                  size="lg"
                  disabled={busy || roleLoading}
                  onClick={() => buyNow(data)}
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ShoppingBag className="h-4 w-4" />
                  )}
                  Buy now
                </Button>
                <AddToCartButtonFull product={cartItem(data)} />
              </div>
            )}
            {actionError && (
              <Alert variant="error" className="mt-3">
                {actionError}
              </Alert>
            )}
            {authorizationRequired && (
              <Alert variant="info" className="mt-3">
                <p>
                  Authorization required. Sign in with a buyer account to purchase this product.
                </p>
                <Link href={loginHref} className="mt-1 inline-block font-medium underline">
                  Sign in and return to this product
                </Link>
              </Alert>
            )}
            <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
              <LockKeyhole className="h-3.5 w-3.5 text-brand-400" />
              Private delivery through short-lived signed links
            </p>
          </div>

          <div className="mt-5 flex items-center gap-3 rounded-xl border border-white/10 bg-ink-900/50 p-4">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-indigo-400 text-sm font-bold text-ink-950">
              {data.seller.name.slice(0, 2).toUpperCase()}
            </span>
            <div>
              <p className="text-sm font-medium text-white">{data.seller.storeName}</p>
              <p className="text-xs text-slate-400">Verified seller · {data.seller.name}</p>
            </div>
          </div>
        </div>
      </div>

      <section className="mt-14 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <h2 className="text-xl font-semibold text-white">About this product</h2>
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-300">
            {data.description}
          </p>
        </div>
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold text-white">
            <Download className="h-4 w-4 text-brand-400" />
            What you get
          </h2>
          <ul className="mt-4 space-y-2 text-sm text-slate-300">
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 text-brand-400" /> Instant access after purchase
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 text-brand-400" /> Re-download from your library
            </li>
            <li className="flex gap-2">
              <CheckCircle2 className="h-4 w-4 text-brand-400" /> Reviews from verified buyers only
            </li>
          </ul>
        </div>
      </section>

      <section id="reviews" className="mt-14 border-t border-white/10 pt-10">
        <h2 className="text-xl font-semibold text-white">
          Reviews <span className="text-base text-slate-500">({reviewCount})</span>
        </h2>
        <div className="mt-5">
          {data.isOwned ? (
            <ReviewForm
              key={myReview?.id ?? "new-review"}
              productId={data.id}
              initialReview={myReview ?? undefined}
              onSaved={(review) => setMyReviewState(review)}
              onDeleted={() => setMyReviewState(null)}
            />
          ) : (
            <p className="text-sm text-slate-400">
              Purchase this product to leave a verified review.
            </p>
          )}
        </div>
        {reviews.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-white/10 px-5 py-8 text-center text-sm text-slate-400">
            No verified reviews yet. Buyers can review after a completed purchase.
          </p>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {reviews.map((review) => (
              <article key={review.id} className="rounded-xl border border-white/10 bg-ink-900 p-5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-white">
                    {review.title ?? "Verified review"}
                  </p>
                  <Rating value={review.rating} />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-slate-300">{review.body}</p>
                <p className="mt-4 text-xs text-slate-500">
                  {review.buyerName} · {new Date(review.createdAt).toLocaleDateString()}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <RecommendationsSection
        productId={data.id}
        limit={4}
        title="You might also like"
        description="Similar approved products chosen from the live catalog."
        className="mt-14 border-t border-white/10 pt-10"
      />
    </main>
  );
}
