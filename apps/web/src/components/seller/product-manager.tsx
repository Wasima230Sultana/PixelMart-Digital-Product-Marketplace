"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { SellerProductView } from "@pixelmart/shared";
import { PageIntro } from "@/components/management/page-intro";
import { StatusBadge } from "@/components/management/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { ApiError } from "@/lib/api";
import { formatUsd } from "@/lib/catalog";
import { sellerProductApi } from "@/lib/management-api";

export function ProductManager() {
  const [products, setProducts] = useState<SellerProductView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setProducts(await sellerProductApi.list());
      setError(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not load your products.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    sellerProductApi
      .list()
      .then((list) => {
        if (!active) return;
        setProducts(list);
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
        description="Create drafts, submit them for approval and manage everything you sell."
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <Card key={product.id} className="flex flex-col">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base">{product.title}</CardTitle>
                  <StatusBadge status={product.status} />
                </div>
                <CardDescription className="line-clamp-2">
                  {product.shortDescription}
                </CardDescription>
              </CardHeader>
              <CardContent className="mt-auto space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-white">{formatUsd(product.price)}</span>
                  <span className="text-slate-500">
                    {product.salesCount} sold · {product.averageRating.toFixed(1)} ★
                  </span>
                </div>
                {product.rejectionReason && (
                  <Alert variant="error">Reason: {product.rejectionReason}</Alert>
                )}
                {!product.isActive && <Alert variant="info">Archived — hidden from buyers.</Alert>}
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/seller/products/${product.id}/edit`}>Edit</Link>
                  </Button>
                  {(!product.isActive ||
                    product.status === "draft" ||
                    product.status === "rejected") && (
                      <Button
                        size="sm"
                        disabled={busyId === product.id}
                        onClick={() => void act(product.id, "submit")}
                      >
                        {product.isActive ? "Submit" : "Restore & submit"}
                      </Button>
                    )}
                  {product.isActive && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busyId === product.id}
                      onClick={() => void act(product.id, "archive")}
                    >
                      Archive
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
