/** Order DTOs and checkout/verification contracts shared by client and server. */

import { z } from "zod";
import type { OrderStatus } from "./constants.js";

export interface OrderItemView {
  productId: string;
  slug?: string;
  title: string;
  price: number;
  currency: string;
  fileName: string;
}

export interface OrderView {
  id: string;
  orderNumber: string;
  items: OrderItemView[];
  subtotal: number;
  total: number;
  currency: string;
  status: OrderStatus;
  paymentProvider: "stripe";
  transactionReference?: string;
  paidAt?: string;
  createdAt: string;
}

/** Returned by checkout; the publishable key is public data by design. */
export interface CheckoutResponse {
  orderId: string;
  orderNumber: string;
  total: number;
  currency: string;
  sessionId: string;
  checkoutUrl: string;
  publishableKey: string;
}

export interface PaymentVerificationResult {
  status: OrderStatus;
  order: OrderView;
}

/** Client sends only a product list — prices, currency and totals are server-computed. */
export const checkoutSchema = z
  .object({
    productIds: z
      .array(
        z
          .string()
          .trim()
          .regex(/^[a-fA-F0-9]{24}$/, "Must be a 24-character hex id"),
      )
      .min(1)
      .max(20)
      .refine((ids) => new Set(ids).size === ids.length, "Products must be unique"),
  })
  .strict();

export const verifyPaymentSchema = z
  .object({
    sessionId: z.string().trim().min(1).max(200),
  })
  .strict();
