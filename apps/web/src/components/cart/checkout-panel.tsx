"use client";

import { useState } from "react";
import Link from "next/link";
import { CreditCard, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import type { CheckoutResponse } from "@pixelmart/shared";
import { formatUsd } from "@/lib/catalog";
import { orderApi, redirectToStripeCheckout } from "@/lib/orders-api";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErrorPanel } from "@/components/ui/state-panel";

interface SummaryRow {
  id: string;
  title: string;
  price: number;
}

/** Reusable server-verified payment panel shared by cart and single-item checkout. */
export function CheckoutPanel({
  productIds,
  summary,
  onAlreadyOwned,
}: {
  productIds: string[];
  summary: SummaryRow[];
  onAlreadyOwned?: () => void;
}) {
  const [checkout, setCheckout] = useState<CheckoutResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | undefined>();

  async function createCheckout(): Promise<void> {
    setBusy(true);
    setError(null);
    setCode(undefined);
    try {
      setCheckout(await orderApi.checkout(productIds));
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not start checkout";
      const errorCode =
        typeof cause === "object" && cause !== null && "code" in cause
          ? String((cause as { code?: unknown }).code ?? "")
          : undefined;
      setError(message);
      setCode(errorCode);
      if (errorCode === "ALREADY_OWNED") onAlreadyOwned?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-ink-900/70 p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-white">Order summary</h2>
      <ul className="mt-4 space-y-2 text-sm">
        {summary.map((item) => (
          <li key={item.id} className="flex justify-between gap-3 text-slate-300">
            <span className="truncate">{item.title}</span>
            <span className="shrink-0 text-slate-100">{formatUsd(item.price)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
        <span className="text-sm font-medium text-slate-300">Estimated total</span>
        <span className="text-xl font-semibold text-brand-400">
          {formatUsd(summary.reduce((sum, item) => sum + item.price, 0))}
        </span>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorPanel message={error} onRetry={createCheckout} />
          {(code === "UNAUTHORIZED" || code === "FORBIDDEN") && (
            <div className="mt-3 text-center text-sm text-slate-400">
              <Link
                href={`/login?next=${encodeURIComponent("/checkout")}`}
                className="text-brand-400 hover:underline"
              >
                Sign in with a buyer account
              </Link>{" "}
              to complete your purchase.
            </div>
          )}
        </div>
      )}

      {!checkout ? (
        <Button
          className="mt-5 w-full"
          size="lg"
          disabled={busy || productIds.length === 0}
          onClick={createCheckout}
        >
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ShieldCheck className="h-4 w-4" />
          )}
          Continue to payment
        </Button>
      ) : (
        <div className="mt-5 space-y-3">
          <Alert variant="success">
            Total verified by the server: <strong>{formatUsd(checkout.total)}</strong> · Order{" "}
            {checkout.orderNumber}
          </Alert>
          <Button
            className="w-full"
            size="lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await redirectToStripeCheckout(checkout);
              } catch (cause) {
                setError(cause instanceof Error ? cause.message : "Could not open Stripe Checkout");
                setBusy(false);
              }
            }}
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CreditCard className="h-4 w-4" />
            )}
            Pay {formatUsd(checkout.total)} with Stripe
          </Button>
        </div>
      )}

      <p className="mt-4 flex items-center gap-2 text-xs text-slate-500">
        <LockKeyhole className="h-3.5 w-3.5 text-brand-400" />
        Prices are verified on the server. Downloads unlock only after payment is confirmed.
      </p>
    </div>
  );
}
