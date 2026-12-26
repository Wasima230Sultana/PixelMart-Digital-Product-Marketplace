"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminProductView, ProductStatus } from "@pixelmart/shared";
import { PageIntro } from "@/components/management/page-intro";
import { StatusBadge } from "@/components/management/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { ApiError } from "@/lib/api";
import { formatUsd } from "@/lib/catalog";
import { adminApi } from "@/lib/management-api";

const FILTERS: Array<{ value: ProductStatus | ""; label: string }> = [
  { value: "pending_review", label: "Awaiting review" },
  { value: "", label: "All products" },
  { value: "approved", label: "Live" },
  { value: "rejected", label: "Rejected" },
  { value: "draft", label: "Drafts" },
];

export function ProductReview() {
  const [status, setStatus] = useState<ProductStatus | "">("pending_review");
  const [products, setProducts] = useState<AdminProductView[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setProducts(await adminApi.products(status || undefined));
      setError(null);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not load products.");
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    let active = true;
    adminApi
      .products(status || undefined)
      .then((list) => {
        if (!active) return;
        setProducts(list);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof ApiError ? cause.message : "Could not load products.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status]);

  async function decide(id: string, action: "approve" | "reject"): Promise<void> {
    const reason = (reasons[id] ?? "").trim();

    if (action === "reject" && (reason.length < 5 || reason.length > 1000)) {
      setError("Enter a rejection reason between 5 and 1000 characters.");
      return;
    }

    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      if (action === "approve") {
        await adminApi.approveProduct(id);
        setNotice("Product approved and published.");
      } else {
        await adminApi.rejectProduct(id, reason);
        setNotice("Product rejected with feedback for the seller.");
      }
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not save the decision.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <PageIntro
        title="Product moderation"
        description="Approve submitted products or send them back with a clear reason."
      />

      <div className="mb-6 max-w-xs space-y-2">
        <Label htmlFor="status">Show</Label>
        <Select
          id="status"
          value={status}
          onChange={(event) => {
            setLoading(true);
            setStatus(event.target.value as ProductStatus | "");
          }}
        >
          {FILTERS.map((filter) => (
            <option key={filter.value} value={filter.value}>
              {filter.label}
            </option>
          ))}
        </Select>
      </div>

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
        <EmptyPanel title="Nothing here" description="No products match this filter." />
      )}

      {!loading && products.length > 0 && (
        <div className="space-y-4">
          {products.map((product) => (
            <Card key={product.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">{product.title}</CardTitle>
                    <CardDescription>
                      {product.seller.storeName} · {formatUsd(product.price)}
                    </CardDescription>
                  </div>
                  <StatusBadge status={product.status} />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="line-clamp-2 text-sm text-slate-400">{product.description}</p>
                {product.rejectionReason && (
                  <Alert variant="error">Rejection reason: {product.rejectionReason}</Alert>
                )}
                {product.status === "pending_review" && (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <Input
                      aria-label={`Rejection reason for ${product.title}`}
                      value={reasons[product.id] ?? ""}
                      onChange={(event) =>
                        setReasons((current) => ({ ...current, [product.id]: event.target.value }))
                      }
                      placeholder="Reason (required to reject)"
                      maxLength={1000}
                      minLength={5}
                      aria-required="true"
                    />
                    <div className="flex shrink-0 gap-2">
                      <Button
                        size="sm"
                        disabled={busyId === product.id}
                        onClick={() => void decide(product.id, "approve")}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          busyId === product.id || (reasons[product.id] ?? "").trim().length < 5
                        }
                        onClick={() => void decide(product.id, "reject")}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
