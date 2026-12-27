"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { CategorySummary, SellerProductView } from "@pixelmart/shared";
import { PageIntro } from "@/components/management/page-intro";
import { StatusBadge } from "@/components/management/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { ApiError } from "@/lib/api";
import { formatUsd } from "@/lib/catalog";
import { sellerProductApi } from "@/lib/management-api";
import { publicGet } from "@/lib/public-api";

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function ProductActions({
  product,
  busy,
  onSubmit,
  onArchive,
}: {
  product: SellerProductView;
  busy: boolean;
  onSubmit: () => void;
  onArchive: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="outline" size="sm">
        <Link href={`/seller/products/${product.id}/edit`}>Edit details</Link>
      </Button>
      {(!product.isActive || product.status === "draft" || product.status === "rejected") && (
        <Button size="sm" disabled={busy} onClick={onSubmit}>
          {product.isActive ? "Submit for review" : "Restore & submit"}
        </Button>
      )}
      {product.isActive && (
        <Button variant="ghost" size="sm" disabled={busy} onClick={onArchive}>
          Archive
        </Button>
      )}
    </div>
  );
}

export function ProductManager() {
  const [products, setProducts] = useState<SellerProductView[]>([]);
  const [categoryNames, setCategoryNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [list, categories] = await Promise.all([
        sellerProductApi.list(),
        publicGet<CategorySummary[]>("/api/categories"),
      ]);
      setProducts(list);
      setCategoryNames(
        Object.fromEntries(categories.map((category) => [category.id, category.name])),
      );
      setError(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not load your products.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([sellerProductApi.list(), publicGet<CategorySummary[]>("/api/categories")])
      .then(([list, categories]) => {
        if (!active) return;
        setProducts(list);
        setCategoryNames(
          Object.fromEntries(categories.map((category) => [category.id, category.name])),
        );
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof ApiError ? cause.message : "Could not load your products.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function act(id: string, action: "submit" | "archive"): Promise<void> {
    setBusyId(id);
    setNotice(null);
    setError(null);
    try {
      if (action === "submit") {
        await sellerProductApi.submit(id);
        setNotice("Product submitted for review.");
      } else {
        await sellerProductApi.archive(id);
        setNotice("Product archived. It is no longer public.");
      }
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "The action could not be completed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <PageIntro
        title="My products"
        description="Track sales and review status, update product details, or submit a draft for approval."
        actions={
          <Button asChild>
            <Link href="/seller/products/new">New product</Link>
          </Button>
        }
      />

      {notice && (
        <div className="mb-4">
          <Alert variant="success">{notice}</Alert>
        </div>
      )}
      {error && (
        <div className="mb-4">
          <ErrorPanel message={error} />
        </div>
      )}
      {loading && <LoadingPanel label="Loading products…" />}

      {!loading && products.length === 0 && (
        <EmptyPanel
          title="No products yet"
          description="Create your first draft to start selling on PixelMart."
        />
      )}

      {!loading && products.length > 0 && (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-white/10 bg-ink-900 md:block">
            <table className="min-w-full divide-y divide-white/10 text-left text-sm">
              <thead className="bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  {[
                    "Product",
                    "Category",
                    "Price",
                    "Sales",
                    "Rating",
                    "Status",
                    "Created",
                    "Actions",
                  ].map((heading) => (
                    <th key={heading} scope="col" className="px-4 py-3 font-medium">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {products.map((product) => (
                  <tr key={product.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="max-w-64 px-4 py-4">
                      <p className="truncate font-medium text-white">{product.title}</p>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                        {product.shortDescription}
                      </p>
                      {product.rejectionReason && (
                        <p className="mt-1 line-clamp-2 text-xs text-rose-300">
                          Rejection reason: {product.rejectionReason}
                        </p>
                      )}
                      {!product.isActive && <p className="mt-1 text-xs text-amber-300">Archived</p>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-slate-300">
                      {categoryNames[product.categoryId] ?? "Unavailable category"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 font-medium text-white">
                      {formatUsd(product.price)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-slate-300">
                      {product.salesCount}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-amber-300">
                      ★ {product.averageRating.toFixed(1)}
                      <span className="ml-1 text-slate-500">({product.reviewCount})</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4">
                      <StatusBadge status={product.status} />
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-slate-400">
                      {formatDate(product.createdAt)}
                    </td>
                    <td className="min-w-56 px-4 py-4">
                      <ProductActions
                        product={product}
                        busy={busyId === product.id}
                        onSubmit={() => void act(product.id, "submit")}
                        onArchive={() => void act(product.id, "archive")}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-4 md:hidden">
            {products.map((product) => (
              <Card key={product.id} className="transition-colors hover:border-white/20">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="text-base">{product.title}</CardTitle>
                      <CardDescription className="mt-1 line-clamp-2">
                        {product.shortDescription}
                      </CardDescription>
                    </div>
                    <StatusBadge status={product.status} />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
                    <div>
                      <dt className="text-xs text-slate-500">Category</dt>
                      <dd className="mt-1 truncate text-slate-200">
                        {categoryNames[product.categoryId] ?? "Unavailable category"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Price</dt>
                      <dd className="mt-1 font-medium text-white">{formatUsd(product.price)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Sales · Rating</dt>
                      <dd className="mt-1 text-slate-200">
                        {product.salesCount} · ★ {product.averageRating.toFixed(1)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Created</dt>
                      <dd className="mt-1 text-slate-200">{formatDate(product.createdAt)}</dd>
                    </div>
                  </dl>
                  {product.rejectionReason && (
                    <Alert variant="error">Rejection reason: {product.rejectionReason}</Alert>
                  )}
                  {!product.isActive && (
                    <Alert variant="info">Archived — hidden from buyers.</Alert>
                  )}
                  <ProductActions
                    product={product}
                    busy={busyId === product.id}
                    onSubmit={() => void act(product.id, "submit")}
                    onArchive={() => void act(product.id, "archive")}
                  />
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
