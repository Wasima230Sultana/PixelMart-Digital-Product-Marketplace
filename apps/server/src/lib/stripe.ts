import { loadEnv, requireEnv } from "../config/env.js";
import { AppError } from "./errors.js";
import { logger } from "./logger.js";

const STRIPE_API = "https://api.stripe.com/v1";

export interface StripeLineItem {
  name: string;
  /** Integer USD cents, matching the order item snapshot. */
  unitAmount: number;
}

export interface CreateCheckoutInput {
  orderId: string;
  orderNumber: string;
  buyerId: string;
  currency: string;
  items: StripeLineItem[];
  successUrl: string;
  cancelUrl: string;
}

export interface StripeCheckoutSession {
  id: string;
  status: "complete" | "open" | "expired";
  payment_status: "paid" | "unpaid" | "no_payment_required";
  payment_intent?: string | null;
  amount_total: number | null;
  currency: string;
}

export interface StripeGateway {
  createCheckoutSession(input: CreateCheckoutInput): Promise<{ id: string; url: string }>;
  retrieveCheckoutSession(sessionId: string): Promise<StripeCheckoutSession>;
}

function toForm(value: Record<string, string | number | undefined>): URLSearchParams {
  const form = new URLSearchParams();
  for (const [key, item] of Object.entries(value)) {
    if (item !== undefined) form.set(key, String(item));
  }
  return form;
}

async function stripeRequest<T>(
  path: string,
  secretKey: string,
  form?: URLSearchParams,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${STRIPE_API}${path}`, {
      method: form ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${secretKey}`,
        ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      },
      body: form,
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    logger.error({ path }, "payment provider request failed");
    throw new AppError(502, "PAYMENT_PROVIDER_ERROR", "Payment provider is unavailable");
  }

  if (!response.ok) {
    logger.error({ path, status: response.status }, "payment provider rejected request");
    throw new AppError(502, "PAYMENT_PROVIDER_ERROR", "Payment provider rejected the request");
  }
  return (await response.json()) as T;
}

/**
 * Minimal Stripe REST gateway: no extra SDK dependency, no webhook secrets.
 * The secret key is read only on the server at call time.
 */
export function createStripeGateway(secretKey: string): StripeGateway {
  return {
    createCheckoutSession(input) {
      const form = toForm({
        mode: "payment",
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        client_reference_id: input.orderNumber,
        "metadata[orderId]": input.orderId,
        "metadata[orderNumber]": input.orderNumber,
        "metadata[buyerId]": input.buyerId,
      });

      input.items.forEach((item, index) => {
        form.set(`line_items[${index}][quantity]`, "1");
        form.set(`line_items[${index}][price_data][currency]`, input.currency.toLowerCase());
        form.set(`line_items[${index}][price_data][unit_amount]`, String(item.unitAmount));
        form.set(`line_items[${index}][price_data][product_data][name]`, item.name);
      });

      return stripeRequest<{ id: string; url: string }>("/checkout/sessions", secretKey, form).then(
        (session) => {
          if (!session.id || !session.url) {
            throw new AppError(502, "PAYMENT_PROVIDER_ERROR", "Payment session was incomplete");
          }
          return { id: session.id, url: session.url };
        },
      );
    },

    retrieveCheckoutSession(sessionId) {
      return stripeRequest<StripeCheckoutSession>(
        `/checkout/sessions/${encodeURIComponent(sessionId)}`,
        secretKey,
      );
    },
  };
}

/** Test-only seam so integration tests inject a deterministic fake provider. */
let testGateway: StripeGateway | undefined;
export function setStripeGatewayForTests(gateway: StripeGateway | undefined): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("Stripe gateway can only be overridden in test mode");
  }
  testGateway = gateway;
}

export function getStripeGateway(): StripeGateway {
  return testGateway ?? createStripeGateway(requireEnv("STRIPE_SECRET_KEY"));
}

export function getStripePublishableKey(): string {
  return requireEnv("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY");
}

function withCheckoutSessionId(successUrl: string): string {
  const url = new URL(successUrl);
  url.searchParams.set("session_id", "{CHECKOUT_SESSION_ID}");
  return url
    .toString()
    .replace(/([?&]session_id=)%7BCHECKOUT_SESSION_ID%7D/i, "$1{CHECKOUT_SESSION_ID}");
}

export function paymentReturnUrls(): { successUrl: string; cancelUrl: string; failedUrl: string } {
  const env = loadEnv();
  return {
    successUrl: withCheckoutSessionId(
      env.STRIPE_SUCCESS_URL ?? `${env.APP_URL}/checkout/success`,
    ),
    cancelUrl: env.STRIPE_CANCEL_URL ?? `${env.APP_URL}/checkout/cancel`,
    failedUrl: env.STRIPE_FAILED_URL ?? `${env.APP_URL}/checkout/failed`,
  };
}
