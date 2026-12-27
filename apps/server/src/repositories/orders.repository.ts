import type { OrderStatus } from "@pixelmart/shared";
import { collection } from "../db/collections.js";
import type { OrderDocument, OrderItem } from "../db/documents.js";
import { buildPurchaseKey } from "@pixelmart/shared";
import { toIdString, toObjectId } from "../lib/ids.js";

export const ordersRepository = {
  findById(id: string) {
    return collection("orders").findOne({ _id: toObjectId(id) });
  },

  findByCheckoutSessionId(sessionId: string) {
    return collection("orders").findOne({ checkoutSessionId: sessionId });
  },

  findByBuyer(buyerId: string) {
    return collection("orders")
      .find({ buyerId: toObjectId(buyerId) })
      .sort({ createdAt: -1 })
      .toArray();
  },

  findBySeller(sellerId: string) {
    return collection("orders")
      .find({ "items.sellerId": toObjectId(sellerId) })
      .sort({ createdAt: -1 })
      .toArray();
  },

  /** Paid ownership check. */
  hasPaidOrder(buyerId: string, productId: string) {
    return collection("orders").findOne(
      {
        buyerId: toObjectId(buyerId),
        status: "paid",
        "items.productId": toObjectId(productId),
      },
      { projection: { _id: 1 } },
    );
  },

  async hasProductReference(productId: string): Promise<boolean> {
    return Boolean(
      await collection("orders").findOne(
        { "items.productId": toObjectId(productId) },
        { projection: { _id: 1 } },
      ),
    );
  },

  hasPaidOrderForReview(orderId: string, buyerId: string, productId: string) {
    return collection("orders").findOne(
      {
        _id: toObjectId(orderId),
        buyerId: toObjectId(buyerId),
        status: "paid",
        "items.productId": toObjectId(productId),
      },
      { projection: { _id: 1 } },
    );
  },

  /** Abandoned checkouts can be renewed rather than blocking a retry. */
  findReusablePending(buyerId: string, productId: string) {
    return collection("orders").findOne({
      buyerId: toObjectId(buyerId),
      status: "pending_payment",
      "items.productId": toObjectId(productId),
    });
  },

  /** Reuse an abandoned checkout only when the buyer has the exact same cart. */
  findReusablePendingForItems(buyerId: string, productIds: string[]) {
    const ids = productIds.map(toObjectId);
    return collection("orders").findOne({
      buyerId: toObjectId(buyerId),
      status: "pending_payment",
      "items.productId": { $all: ids },
      items: { $size: ids.length },
    });
  },

  findByPurchaseKey(buyerId: string, productId: string) {
    return collection("orders").findOne({
      purchaseKey: buildPurchaseKey(buyerId, productId),
    });
  },

  async create(document: OrderDocument): Promise<OrderDocument> {
    await collection("orders").insertOne(document);
    return document;
  },

  /** Keep a renewed abandoned checkout in sync with current product snapshots. */
  async updatePendingSnapshot(
    id: string,
    buyerId: string,
    items: OrderItem[],
    total: number,
  ): Promise<void> {
    await collection("orders").updateOne(
      { _id: toObjectId(id), status: "pending_payment", buyerId: toObjectId(buyerId) },
      {
        $set: {
          items,
          subtotal: total,
          total,
          purchaseKey: items.map((item) => buildPurchaseKey(buyerId, toIdString(item.productId))),
          updatedAt: new Date(),
        },
      },
    );
  },

  /** Attach (or renew) the Stripe Checkout Session id on a pending order. */
  async setCheckoutSessionId(id: string, checkoutSessionId: string): Promise<void> {
    await collection("orders").updateOne(
      { _id: toObjectId(id) },
      { $set: { checkoutSessionId, updatedAt: new Date() } },
    );
  },

  /**
   * Compare-and-set fulfillment: only the exact pending order bound to this
   * verified Stripe session can become paid. Concurrent or replayed calls
   * cannot fulfill twice.
   */
  async markPaid(
    id: string,
    checkoutSessionId: string,
    paymentIntentId?: string | null,
    adminConfirmedBy?: string,
  ): Promise<boolean> {
    const now = new Date();
    const result = await collection("orders").updateOne(
      { _id: toObjectId(id), status: "pending_payment", checkoutSessionId },
      {
        $set: {
          status: "paid",
          paidAt: now,
          updatedAt: now,
          ...(paymentIntentId ? { paymentIntentId } : {}),
          ...(adminConfirmedBy ? { adminConfirmedBy } : {}),
        },
      },
    );
    return result.modifiedCount === 1;
  },

  /** Failed or expired payment: transition only from pending_payment. */
  async markFailed(id: string): Promise<boolean> {
    const result = await collection("orders").updateOne(
      { _id: toObjectId(id), status: "pending_payment" },
      { $set: { status: "failed", updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },

  /** Compare-and-set transition; only a pending order can become paid. */
  async transitionStatus(
    id: string,
    from: OrderStatus,
    to: OrderStatus,
    extra: Partial<OrderDocument> = {},
  ): Promise<boolean> {
    const result = await collection("orders").updateOne(
      { _id: toObjectId(id), status: from },
      { $set: { ...extra, status: to, updatedAt: new Date() } },
    );
    return result.modifiedCount === 1;
  },

  async setPaymentReferences(
    id: string,
    paymentIntentId: string,
    checkoutSessionId: string,
  ): Promise<boolean> {
    const result = await collection("orders").updateOne(
      { _id: toObjectId(id) },
      {
        $set: {
          paymentIntentId,
          checkoutSessionId,
          updatedAt: new Date(),
        },
      },
    );
    return result.modifiedCount === 1;
  },
};
