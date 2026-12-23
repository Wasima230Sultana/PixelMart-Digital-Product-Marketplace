"use client";

import { useEffect, useState } from "react";
import type { OrderView } from "@pixelmart/shared";
import { orderApi } from "@/lib/orders-api";
import { PaymentStatusView } from "./payment-status-view";

/** Records an unpaid/expired Stripe session as failed without granting access. */
export function PaymentFailedView({ sessionId }: { sessionId: string }) {
  const [order, setOrder] = useState<OrderView | null>(null);
  const [loading, setLoading] = useState(Boolean(sessionId));

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    orderApi
      .verify(sessionId)
      .then((result) => {
        if (active) setOrder(result.order);
      })
      .catch(() => {
        // The failed page remains useful even if the session cannot be retrieved.
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sessionId]);

  return (
    <PaymentStatusView
      variant="failed"
      title="Payment failed"
      description="Your payment was declined or expired. No files were unlocked and your cart is still saved, so you can try again."
      loading={loading}
      order={order}
    />
  );
}
