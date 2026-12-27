import type { CheckoutResponse, OrderView, PaymentVerificationResult } from "@pixelmart/shared";
import { apiGet, apiPost } from "./api";

declare global {
  interface Window {
    Stripe?: (publishableKey: string) => {
      redirectToCheckout: (options: { sessionId: string }) => Promise<{
        error?: { message?: string };
      }>;
    };
  }
}

const STRIPE_JS_URL = "https://js.stripe.com/v3/";
let stripeScriptPromise: Promise<void> | undefined;

function loadStripeJs(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("Browser only"));
  if (window.Stripe) return Promise.resolve();
  if (!stripeScriptPromise) {
    stripeScriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = STRIPE_JS_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        stripeScriptPromise = undefined;
        reject(new Error("Could not load Stripe.js"));
      };
      document.head.appendChild(script);
    });
  }
  return stripeScriptPromise;
}

/** Uses the public publishable key for Stripe.js, with the Checkout URL as fallback. */
export async function redirectToStripeCheckout(checkout: CheckoutResponse): Promise<void> {
  try {
    await loadStripeJs();
    if (!window.Stripe) throw new Error("Stripe.js unavailable");
    const stripe = window.Stripe(checkout.publishableKey);
    const result = await stripe.redirectToCheckout({ sessionId: checkout.sessionId });
    if (result.error) throw new Error(result.error.message ?? "Stripe redirect failed");
  } catch {
    window.location.assign(checkout.checkoutUrl);
  }
}

export async function downloadPurchasedProduct(productId: string): Promise<string> {
  const ticket = await apiGet<{ url: string | null; expiresIn: number; message: string }>(
    `/api/products/${encodeURIComponent(productId)}/download`,
  );
  if (!ticket.url) return ticket.message;
  const link = document.createElement("a");
  link.href = ticket.url;
  link.rel = "noopener noreferrer";
  link.click();
  return "";
}

export const orderApi = {
  checkout: (productIds: string[]) =>
    apiPost<CheckoutResponse>("/api/orders/checkout", { productIds }),
  verify: (sessionId: string) =>
    apiPost<PaymentVerificationResult>("/api/orders/verify", { sessionId }),
  mine: () => apiGet<OrderView[]>("/api/orders/me"),
  get: (id: string) => apiGet<OrderView>(`/api/orders/${encodeURIComponent(id)}`),
};
