import type { OrderStatus } from "@pixelmart/shared";
import { collection } from "../db/collections.js";
import type { OrderDocument } from "../db/documents.js";
import { buildPurchaseKey } from "@pixelmart/shared";
import { toObjectId } from "../lib/ids.js";

export const ordersRepository = {
  findById(id: string) {
    return collection("orders").findOne({ _id: toObjectId(id) });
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

  /** Abandoned checkouts can be renewed rather than blocking a retry. */
  findReusablePending(buyerId: string, productId: string) {
    return collection("orders").findOne({
      buyerId: toObjectId(buyerId),
      status: "pending_payment",
      "items.productId": toObjectId(productId),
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
