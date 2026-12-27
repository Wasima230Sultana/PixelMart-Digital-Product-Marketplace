import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import {
  ERROR_CODES,
  buildPurchaseKey,
  type CheckoutResponse,
  type OrderItemView,
  type OrderView,
  type PaymentVerificationResult,
} from "@pixelmart/shared";
import type { OrderDocument, OrderItem, ProductDocument } from "../db/documents.js";
import { AppError, conflict, notFound } from "../lib/errors.js";
import { isMongoDuplicateKey } from "../lib/errors.js";
import { toIdString, toObjectId } from "../lib/ids.js";
import { logger } from "../lib/logger.js";
import {
  getStripeGateway,
  getStripePublishableKey,
  paymentReturnUrls,
  type StripeGateway,
} from "../lib/stripe.js";
import { ordersRepository } from "../repositories/orders.repository.js";
import { productsRepository } from "../repositories/products.repository.js";
import { usersRepository } from "../repositories/users.repository.js";
import { requireActiveUser, requireRole } from "./access.js";

const iso = (value: Date): string => new Date(value).toISOString();

export function toOrderView(
  doc: OrderDocument,
  productSlugs: ReadonlyMap<string, string> = new Map(),
): OrderView {
  const items: OrderItemView[] = doc.items.map((item) => {
    const productId = toIdString(item.productId);
    const slug = item.slug ?? productSlugs.get(productId);
    return {
      productId,
      ...(slug ? { slug } : {}),
      title: item.title,
      price: item.price,
      currency: item.currency,
      fileName: item.fileName,
    };
  });
  return {
    id: toIdString(doc._id ?? doc.buyerId),
    orderNumber: doc.orderNumber,
    items,
    subtotal: doc.subtotal,
    total: doc.total,
    currency: doc.currency,
    status: doc.status,
    paymentProvider: "stripe",
    ...(doc.paymentIntentId || doc.checkoutSessionId
      ? { transactionReference: doc.paymentIntentId ?? doc.checkoutSessionId }
      : {}),
    ...(doc.paidAt ? { paidAt: iso(doc.paidAt) } : {}),
    createdAt: iso(doc.createdAt),
  };
}

function orderNumber(): string {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `PM-${date}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

/** Embedded, immutable line-item snapshot: later product edits never change it. */
function toOrderItem(product: ProductDocument): OrderItem {
  const id = product._id;
  if (!id) throw notFound("Product not found");
  return {
    productId: id,
    slug: product.slug,
    sellerId: product.sellerId,
    title: product.title,
    price: product.price,
    currency: product.currency,
    fileName: product.digitalAsset.fileName,
  };
}

async function loadPurchasableProducts(productIds: string[]): Promise<ProductDocument[]> {
  const sellers = await usersRepository.findActiveSellers();
  const allowedSellers = sellers.flatMap((user) => (user._id ? [user._id] : []));
  const found = await productsRepository.findByIds(productIds.map(toObjectId));

  // Approved + active + active seller, matching the public catalog rule.
  const byId = new Map(
    found
      .filter(
        (product) =>
          product.status === "approved" &&
          product.isActive &&
          allowedSellers.some((id) => id.equals(product.sellerId)),
      )
      .map((product) => [toIdString(product._id ?? ""), product]),
  );

  const ordered = productIds.map((id) => byId.get(id));
  if (ordered.some((product) => !product)) {
    throw notFound("One or more products are no longer available");
  }
  return ordered as ProductDocument[];
}

async function assertNotOwned(buyerId: string, productIds: string[]): Promise<void> {
  const checks = await Promise.all(
    productIds.map(async (productId) => ({
      productId,
      owned: Boolean(await ordersRepository.hasPaidOrder(buyerId, productId)),
    })),
  );
  const owned = checks.filter((check) => check.owned).map((check) => check.productId);
  if (owned.length > 0) {
    throw conflict("You already own one or more products in this cart", ERROR_CODES.ALREADY_OWNED);
  }
}

async function createStripeSession(
  orderId: string,
  orderNumber: string,
  buyerId: string,
  items: OrderItem[],
  total: number,
  gateway: StripeGateway,
): Promise<{ id: string; url: string }> {
  const { successUrl, cancelUrl } = paymentReturnUrls();
  try {
    return await gateway.createCheckoutSession({
      orderId,
      orderNumber,
      buyerId,
      currency: "USD",
      items: items.map((item) => ({ name: item.title, unitAmount: item.price })),
      successUrl,
      cancelUrl,
    });
  } catch (error) {
    // Do not leave an unusable pending order blocking a retry.
    await ordersRepository.markFailed(orderId);
    throw error;
  }
}

/**
 * FR-19..FR-22: buyer-only, server-computed totals, ownership gate,
 * pending-order reuse with a freshly renewed Stripe session.
 */
export async function startCheckout(
  buyerId: string,
  productIds: string[],
  gateway: StripeGateway = getStripeGateway(),
): Promise<CheckoutResponse> {
  await requireRole(buyerId, "buyer");
  await assertNotOwned(buyerId, productIds);

  const products = await loadPurchasableProducts(productIds);
  const items = products.map(toOrderItem);
  const total = items.reduce((sum, item) => sum + item.price, 0);
  const purchaseKeys = productIds.map((id) => buildPurchaseKey(buyerId, id));

  const reusable = await ordersRepository.findReusablePendingForItems(buyerId, productIds);
  const now = new Date();
  let orderId: string;
  const orderNumberValue = reusable?.orderNumber ?? orderNumber();

  if (reusable?._id) {
    orderId = toIdString(reusable._id);
    // Never reuse stale prices or item snapshots from an abandoned checkout.
    await ordersRepository.updatePendingSnapshot(orderId, buyerId, items, total);
  } else {
    const id = new ObjectId();
    const document: OrderDocument = {
      _id: id,
      orderNumber: orderNumberValue,
      buyerId: toObjectId(buyerId),
      items,
      subtotal: total,
      total,
      currency: "USD",
      status: "pending_payment",
      paymentProvider: "stripe",
      purchaseKey: purchaseKeys,
      createdAt: now,
      updatedAt: now,
    };
    await ordersRepository.create(document);
    orderId = id.toHexString();
  }

  const session = await createStripeSession(
    orderId,
    orderNumberValue,
    buyerId,
    items,
    total,
    gateway,
  );
  await ordersRepository.setCheckoutSessionId(orderId, session.id);

  return {
    orderId,
    orderNumber: orderNumberValue,
    total,
    currency: "USD",
    sessionId: session.id,
    checkoutUrl: session.url,
    publishableKey: getStripePublishableKey(),
  };
}

/**
 * No webhook: the success return asks Express to retrieve the session from
 * Stripe with the secret key. Only a verified `paid` session can fulfill the
 * order, and the compare-and-set transition plus unique indexes block replays.
 */
export async function verifyPayment(
  buyerId: string,
  sessionId: string,
  gateway: StripeGateway = getStripeGateway(),
  adminConfirmedBy?: string,
): Promise<PaymentVerificationResult> {
  await requireActiveUser(buyerId);

  const order = await ordersRepository.findByCheckoutSessionId(sessionId);
  if (!order || !order._id) throw notFound("Checkout session not found");
  const orderId = toIdString(order._id);
  if (toIdString(order.buyerId) !== buyerId) {
    throw new AppError(
      403,
      ERROR_CODES.OWNERSHIP_VIOLATION,
      "You do not own this checkout session",
    );
  }

  const session = await gateway.retrieveCheckoutSession(sessionId);
  if (session.id !== sessionId) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, "Payment session mismatch");
  }
  if (session.amount_total !== order.total || session.currency.toUpperCase() !== order.currency) {
    await ordersRepository.markFailed(orderId);
    throw conflict("Payment amount does not match this order");
  }

  if (
    session.status === "expired" ||
    (session.status === "complete" && session.payment_status !== "paid")
  ) {
    await ordersRepository.markFailed(orderId);
    return { status: "failed", order: toOrderView((await ordersRepository.findById(orderId))!) };
  }

  if (session.status !== "complete" || session.payment_status !== "paid") {
    // Still open at Stripe: no goods and no ownership yet.
    return { status: order.status, order: toOrderView(order) };
  }

  let fulfilled: boolean;
  try {
    fulfilled = await ordersRepository.markPaid(
      orderId,
      sessionId,
      session.payment_intent,
      adminConfirmedBy,
    );
  } catch (error) {
    if (isMongoDuplicateKey(error)) {
      await ordersRepository.markFailed(orderId);
      throw conflict("One or more products were purchased concurrently", ERROR_CODES.ALREADY_OWNED);
    }
    throw error;
  }

  if (fulfilled) {
    // Sales counters move only on the single winning transition.
    await Promise.all(
      order.items.map((item) => productsRepository.incrementSalesCount(toIdString(item.productId))),
    );
    return { status: "paid", order: toOrderView((await ordersRepository.findById(orderId))!) };
  }

  // Replay or duplicate verification: never double-fulfill.
  const current = await ordersRepository.findById(orderId);
  if (!current) throw notFound("Order not found");
  if (current.status === "paid") {
    logger.info({ orderId, sessionId }, "duplicate payment verification ignored");
    return { status: "paid", order: toOrderView(current) };
  }
  return { status: current.status, order: toOrderView(current) };
}

/**
 * Admin-triggered verification still requires Stripe to confirm the payment.
 * No admin action can mark an unverified order as paid.
 */
export async function confirmPaymentByAdmin(
  orderId: string,
  adminUserId: string,
  gateway: StripeGateway = getStripeGateway(),
): Promise<OrderView> {
  await requireRole(adminUserId, "admin");
  const order = await ordersRepository.findById(orderId);
  if (!order || !order._id) throw notFound("Order not found");
  if (order.status === "paid") return toOrderView(order);
  if (order.status !== "pending_payment") {
    throw conflict("Only pending payment orders can be verified");
  }
  if (!order.checkoutSessionId) {
    throw conflict("This order has no Stripe session to verify");
  }

  const result = await verifyPayment(
    toIdString(order.buyerId),
    order.checkoutSessionId,
    gateway,
    adminUserId,
  );
  if (result.status !== "paid") {
    throw conflict("Stripe has not verified this payment; the order remains unpaid");
  }
  return result.order;
}

export async function listMyOrders(buyerId: string): Promise<OrderView[]> {
  await requireActiveUser(buyerId);
  const orders = await ordersRepository.findByBuyer(buyerId);
  const productSlugs = await orderProductSlugs(orders);
  return orders.map((order) => toOrderView(order, productSlugs));
}

export async function getMyOrder(buyerId: string, orderId: string): Promise<OrderView> {
  await requireActiveUser(buyerId);
  const order = await ordersRepository.findById(orderId);
  if (!order || toIdString(order.buyerId) !== buyerId) throw notFound("Order not found");
  const productSlugs = await orderProductSlugs([order]);
  return toOrderView(order, productSlugs);
}

async function orderProductSlugs(orders: OrderDocument[]): Promise<Map<string, string>> {
  const productIds = [
    ...new Map(
      orders.flatMap((order) =>
        order.items
          .filter((item) => !item.slug)
          .map((item) => [toIdString(item.productId), item.productId] as const),
      ),
    ).values(),
  ];
  const products = await productsRepository.findByIds(productIds);
  return new Map(
    products.flatMap((product) => {
      const id = product._id?.toHexString();
      return id && product.slug ? [[id, product.slug] as const] : [];
    }),
  );
}
