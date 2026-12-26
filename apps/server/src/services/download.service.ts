import { loadEnv } from "../config/env.js";
import { forbidden, notFound } from "../lib/errors.js";
import { assertDigitalFileStorageEnabled, getStorage } from "../lib/storage.js";import { ordersRepository } from "../repositories/orders.repository.js";
import { productsRepository } from "../repositories/products.repository.js";

export interface DownloadTicket {
  url: string;
  expiresIn: number;
}

/**
 * Entitlement comes only from a paid order — never from the current role.
 * The same check is repeated by the local download endpoint before streaming.
 */

export async function issueDownloadTicket(
  buyerId: string,
  productId: string,
): Promise<DownloadTicket> {
  assertDigitalFileStorageEnabled();

  const product = await productsRepository.findById(productId);
  if (!product || !product._id) throw notFound("Product not found");
  if (!(await ordersRepository.hasPaidOrder(buyerId, productId))) {
    throw forbidden("You need to purchase this product to download it");
  }

  const expiresIn = loadEnv().SIGNED_URL_TTL_SECONDS;
  const url = await getStorage().signer.signGet(product.digitalAsset.fileKey, expiresIn, {
    buyerId,
    productId,
  });
  return { url, expiresIn };
}
