"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Loader2,
  RotateCcw,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import type { OrderView } from "@pixelmart/shared";
import { formatUsd } from "@/lib/catalog";
import { downloadPurchasedProduct } from "@/lib/orders-api";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorPanel } from "@/components/ui/state-panel";

type Variant = "success" | "pending" | "failed" | "cancel";

const COPY: Record<Variant, { icon: typeof CheckCircle2; color: string; eyebrow: string }> = {
  success: { icon: CheckCircle2, color: "text-emerald-400", eyebrow: "Payment confirmed" },
  pending: { icon: AlertCircle, color: "text-brand-400", eyebrow: "Payment verification" },
  failed: { icon: XCircle, color: "text-red-400", eyebrow: "Payment not completed" },
  cancel: { icon: AlertCircle, color: "text-amber-400", eyebrow: "Checkout cancelled" },
};

/** One reusable presentation for success, failed and cancelled payment returns. */
export function PaymentStatusView({
  variant,
  title,
  description,
  order,
  loading = false,
  error = null,
  onRetry,
  showDownload = false,
}: {
  variant: Variant;
  title: string;
  description: string;
  order?: OrderView | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  showDownload?: boolean;
}) {
  const { icon: Icon, color, eyebrow } = COPY[variant];
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  async function download(productId: string): Promise<void> {
    setDownloadingId(productId);
    setDownloadError(null);
    try {
      await downloadPurchasedProduct(productId);
    } catch (cause) {
      setDownloadError(cause instanceof Error ? cause.message : "Could not prepare your download");
    } finally {
      setDownloadingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-14 sm:py-20">
      <div className="text-center">
        {loading ? (
          <Loader2 className="mx-auto h-12 w-12 animate-spin text-brand-400" />
        ) : (
          <Icon className={`mx-auto h-12 w-12 ${color}`} />
        )}
        <p className="mt-5 text-xs uppercase tracking-widest text-brand-400">{eyebrow}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">{title}</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-400">
          {description}
        </p>
      </div>

      {error && (
        <div className="mt-8">
          <ErrorPanel message={error} onRetry={onRetry} />
        </div>
      )}

      {order && (
        <Card className="mt-8">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Order {order.orderNumber}</CardTitle>
              <p className="mt-1 text-xs text-slate-500">
                {new Date(order.createdAt).toLocaleString()}
              </p>
            </div>
            <Badge variant={order.status === "paid" ? "success" : "warning"}>
              {order.status.replace("_", " ")}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="divide-y divide-white/10">
              {order.items.map((item) => (
                <li key={item.productId} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-white">{item.title}</p>
                    <p className="text-xs text-slate-500">{item.fileName}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm text-slate-200">{formatUsd(item.price)}</span>
                    {showDownload && order.status === "paid" && (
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
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <span className="text-sm text-slate-400">Total paid</span>
              <span className="text-lg font-semibold text-brand-400">{formatUsd(order.total)}</span>
            </div>
            {downloadError && <Alert variant="error">{downloadError}</Alert>}
          </CardContent>
        </Card>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {variant === "success" ? (
          <>
            <Button asChild>
              <Link href="/orders">
                <ShoppingBag className="h-4 w-4" />
                View purchases
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/products">Explore more products</Link>
            </Button>
          </>
        ) : (
          <>
            <Button asChild>
              <Link href="/cart">
                <RotateCcw className="h-4 w-4" />
                Return to cart
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/products">Explore products</Link>
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
