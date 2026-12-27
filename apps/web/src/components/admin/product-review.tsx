"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import type { AdminProductFilter, AdminProductView } from "@pixelmart/shared";
import { PageIntro } from "@/components/management/page-intro";
import { StatusBadge } from "@/components/management/status-badge";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";
import { ApiError } from "@/lib/api";
import { formatUsd } from "@/lib/catalog";
import { adminApi } from "@/lib/management-api";

const FILTERS: Array<{ value: AdminProductFilter | ""; label: string }> = [
  { value: "pending_review", label: "Awaiting review" },
  { value: "", label: "All products" },
  { value: "approved", label: "Live" },
  { value: "rejected", label: "Rejected" },
  { value: "draft", label: "Drafts" },
  { value: "archived", label: "Archived" },
];

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function ProductReview() {
  const [status, setStatus] = useState<AdminProductFilter | "">("pending_review");
  const [products, setProducts] = useState<AdminProductView[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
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

  async function archive(id: string): Promise<void> {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await adminApi.archiveProduct(id);
      setNotice("Product archived and removed from the public catalog.");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not archive the product.");
    } finally {
      setBusyId(null);
    }
  }

  async function remove(product: AdminProductView): Promise<void> {
    if (!window.confirm(`Permanently delete "${product.title}"? This cannot be undone.`)) return;

    setBusyId(product.id);
    setError(null);
    setNotice(null);
    try {
      await adminApi.deleteProduct(product.id);
      setNotice("Product deleted.");
      await load();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not delete the product.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-10">
      <PageIntro
        title="Product moderation"
        description="Review submissions, manage published products, and inspect archived listings."
      />

      <div className="mb-6 max-w-xs space-y-2">
        <Label htmlFor="status">Show</Label>
        <Select
          id="status"
          value={status}
          onChange={(event) => {
            setLoading(true);
            setStatus(event.target.value as AdminProductFilter | "");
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
        <div className="overflow-x-auto rounded-xl border border-white/10">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-white/5 text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th scope="col" className="px-4 py-3">
                  Product
                </th>
                <th scope="col" className="px-4 py-3">
                  Seller
                </th>
                <th scope="col" className="px-4 py-3">
                  Category
                </th>
                <th scope="col" className="px-4 py-3">
                  Price
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3">
                  Submission date
                </th>
                <th scope="col" className="px-4 py-3">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {products.map((product) => {
                const isArchived = !product.isActive;
                const isExpanded = expandedId === product.id;
                const isBusy = busyId === product.id;

                return (
                  <Fragment key={product.id}>
                    <tr className="align-top">
                      <td className="max-w-52 px-4 py-4 font-medium text-white">
                        <span className="block truncate">{product.title}</span>
                      </td>
                      <td className="px-4 py-4 text-slate-300">
                        <span className="block">{product.seller.storeName}</span>
                        <span className="text-xs text-slate-500">{product.seller.name}</span>
                      </td>
                      <td className="px-4 py-4 text-slate-300">{product.categoryName}</td>
                      <td className="whitespace-nowrap px-4 py-4 text-slate-300">
                        {formatUsd(product.price)}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={isArchived ? "archived" : product.status} />
                        {product.rejectionReason && (
                          <p className="mt-2 max-w-48 text-xs text-rose-300">
                            Reason: {product.rejectionReason}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 text-slate-300">
                        {product.submittedAt
                          ? formatDate(product.submittedAt)
                          : product.status === "draft"
                            ? "Not submitted"
                            : formatDate(product.createdAt)}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex min-w-56 flex-wrap gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            aria-expanded={isExpanded}
                            aria-controls={`product-details-${product.id}`}
                            onClick={() => setExpandedId(isExpanded ? null : product.id)}
                          >
                            {isExpanded ? "Hide details" : "View"}
                          </Button>
                          {product.status === "pending_review" && !isArchived && (
                            <>
                              <Button
                                type="button"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => void decide(product.id, "approve")}
                              >
                                Approve
                              </Button>
                              <div className="flex w-full gap-2">
                                <Input
                                  aria-label={`Rejection reason for ${product.title}`}
                                  value={reasons[product.id] ?? ""}
                                  onChange={(event) =>
                                    setReasons((current) => ({
                                      ...current,
                                      [product.id]: event.target.value,
                                    }))
                                  }
                                  placeholder="Reason required"
                                  maxLength={1000}
                                  minLength={5}
                                  aria-required="true"
                                  className="min-w-32"
                                />
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={isBusy || (reasons[product.id] ?? "").trim().length < 5}
                                  onClick={() => void decide(product.id, "reject")}
                                >
                                  Reject
                                </Button>
                              </div>
                            </>
                          )}
                          {!isArchived && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void archive(product.id)}
                            >
                              Archive
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => void remove(product)}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr key={`${product.id}-details`}>
                        <td
                          id={`product-details-${product.id}`}
                          colSpan={7}
                          className="bg-white/[0.03] px-4 py-4 text-sm text-slate-300"
                        >
                          <div className="grid gap-3 md:grid-cols-2">
                            <p>
                              <span className="font-medium text-white">Description:</span>{" "}
                              {product.description}
                            </p>
                            <p>
                              <span className="font-medium text-white">File:</span>{" "}
                              {product.asset.fileName} ({product.asset.mimeType},{" "}
                              {product.asset.sizeBytes.toLocaleString()} bytes)
                            </p>
                            {product.rejectionReason && (
                              <p className="md:col-span-2">
                                <span className="font-medium text-white">Rejection reason:</span>{" "}
                                {product.rejectionReason}
                              </p>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
