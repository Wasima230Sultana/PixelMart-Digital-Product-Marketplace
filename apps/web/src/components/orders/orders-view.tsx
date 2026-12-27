"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, Loader2, ShoppingBag } from "lucide-react";
import type { OrderView } from "@pixelmart/shared";
import { useSession } from "@/lib/auth-client";
import { useRole } from "@/hooks/use-role";
import { formatUsd } from "@/lib/catalog";
import { downloadPurchasedProduct, orderApi } from "@/lib/orders-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyPanel, ErrorPanel, LoadingPanel } from "@/components/ui/state-panel";

function paymentStatusLabel(status: OrderView["status"]): string {
  if (status === "pending_payment") return "Pending";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function OrdersView() {
  const { data: session, isPending } = useSession();
  const { role } = useRole();
  const [orders, setOrders] = useState<OrderView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    if (isPending || !session) return;
    let active = true;
    orderApi
      .mine()
      .then((result) => {
        if (active) {
          setOrders(result);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load your orders");
      });
    return () => {
      active = false;
    };
  }, [session, isPending]);

  async function download(productId: string): Promise<void> {
    setDownloadingId(productId);
    setError(null);
    setNotice(null);
    try {
      const message = await downloadPurchasedProduct(productId);
      if (message) setNotice(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not prepare the download");
    } finally {
      setDownloadingId(null);
    }
  }

  if (isPending) return <LoadingPanel label="Checking your session…" />;
  if (!session) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16">
        <EmptyPanel title="Sign in to view your purchases" />
        <div className="mt-4 flex justify-center gap-3">
          <Button asChild size="sm">
            <Link href="/login">Log in</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/register">Create account</Link>
          </Button>
        </div>
      </main>
    );
  }
  if (error && !orders) return <ErrorPanel message={error} className="mx-auto max-w-4xl mt-16" />;
  if (!orders) return <LoadingPanel label="Loading your purchases…" />;

  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:py-16">
      <p className="text-xs uppercase tracking-widest text-brand-400">Library</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">Your purchases</h1>
      <p className="mt-2 text-sm text-slate-400">
        Paid purchases are listed here. Digital file delivery status is shown when you try to
        download.
      </p>

      {notice && (
        <Alert variant="info" className="mt-6">
          {notice}
        </Alert>
      )}
      {error && (
        <Alert variant="error" className="mt-6">
          {error}
        </Alert>
      )}

      {orders.length === 0 ? (
        <div className="mt-8">
          <EmptyPanel
            title="No orders yet"
            description="Once you complete a purchase, your files will appear here for re-download."
          />
          <div className="mt-4 text-center">
            <Button asChild>
              <Link href="/products">
                <ShoppingBag className="h-4 w-4" />
                Explore products
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {orders.map((order) => (
            <Card key={order.id} id={order.id}>
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base">{order.orderNumber}</CardTitle>
                  <p className="mt-1 text-xs text-slate-500">
                    {new Date(order.createdAt).toLocaleString()}
                  </p>
                  <p className="mt-1 break-all text-xs text-slate-500">Order ID: {order.id}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500">
                      Payment status
                    </p>
                    <Badge
                      variant={
                        order.status === "paid"
                          ? "success"
                          : order.status === "failed"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {paymentStatusLabel(order.status)}
                    </Badge>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-wide text-slate-500">
                      Order status
                    </p>
                    <Badge variant="neutral">{order.status.replace("_", " ")}</Badge>
                  </div>
                  <span className="text-sm font-semibold text-brand-400">
                    {formatUsd(order.total)}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-white/10">
                  {order.items.map((item) => (
                    <li
                      key={item.productId}
                      className="flex items-center justify-between gap-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white">{item.title}</p>
                        <p className="text-xs text-slate-500">
                          {item.fileName} · {formatUsd(item.price)}
                        </p>
                        {order.status === "paid" && role === "buyer" && item.slug && (
                          <Link
                            href={`/products/${encodeURIComponent(item.slug)}#reviews`}
                            className="mt-1 inline-block text-xs text-brand-300 hover:underline"
                          >
                            Review or manage review
                          </Link>
                        )}
                      </div>
                      {order.status === "paid" && (
                        <Button
                          size="sm"
                          disabled={downloadingId === item.productId}
                          onClick={() => download(item.productId)}
                        >
                          {downloadingId === item.productId ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          Download
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
                <details className="mt-4 border-t border-white/10 pt-4">
                  <summary className="cursor-pointer text-sm font-medium text-brand-300">
                    Order details and transaction
                  </summary>
                  <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-slate-500">Order ID</dt>
                      <dd className="break-all text-slate-200">{order.id}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Payment provider</dt>
                      <dd className="text-slate-200">{order.paymentProvider}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-slate-500">Transaction reference</dt>
                      <dd className="break-all text-slate-200">
                        {order.transactionReference ?? "Not available for this order"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Paid at</dt>
                      <dd className="text-slate-200">
                        {order.paidAt ? new Date(order.paidAt).toLocaleString() : "Not paid"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-slate-500">Order total</dt>
                      <dd className="text-slate-200">{formatUsd(order.total)}</dd>
                    </div>
                  </dl>
                </details>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
