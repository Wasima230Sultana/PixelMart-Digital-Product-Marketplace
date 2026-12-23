"use client";

import { useEffect, useState } from "react";
import type { PaymentVerificationResult } from "@pixelmart/shared";
import { orderApi } from "@/lib/orders-api";
import { PaymentStatusView } from "./payment-status-view";

/** Called on the Stripe success return; Express verifies the session with Stripe. */
export function PaymentSuccessView({ sessionId }: { sessionId: string }) {
  const [result, setResult] = useState<PaymentVerificationResult | null>(null);
  const [loading, setLoading] = useState(Boolean(sessionId));
  const [error, setError] = useState<string | null>(
    sessionId ? null : "Missing payment session in the return URL.",
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    orderApi
      .verify(sessionId)
      .then((verified) => {
        if (!active) return;
        setResult(verified);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(cause instanceof Error ? cause.message : "Could not verify your payment");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sessionId, attempt]);

  function retry(): void {
    setLoading(true);
    setError(null);
    setAttempt((current) => current + 1);
  }

  if (result?.status === "failed" || result?.status === "refunded") {
    return (
      <PaymentStatusView
        variant="failed"
        title="We could not confirm your payment"
        description="Your order was not fulfilled and no download access was granted. You can retry from your cart."
        order={result.order}
      />
    );
  }

  if (result?.status === "pending_payment") {
    return (
      <PaymentStatusView
        variant="failed"
        title="Payment is still pending"
        description="Stripe has not confirmed this session as paid yet. Check your payment method or try again."
        order={result.order}
        onRetry={retry}
      />
    );
  }

  return (
    <PaymentStatusView
      variant="success"
      title="Your purchase is ready"
      description="Payment was verified and your private download links are now unlocked."
      loading={loading}
      error={error}
      onRetry={retry}
      order={result?.status === "paid" ? result.order : null}
      showDownload
    />
  );
}
