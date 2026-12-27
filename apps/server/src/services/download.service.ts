import { forbidden, notFound } from "../lib/errors.js";
import { ordersRepository } from "../repositories/orders.repository.js";
import { productsRepository } from "../repositories/products.repository.js";

export interface DownloadTicket {
  url: string | null;
  expiresIn: number;
  message: string;
}

/**
 * Entitlement comes only from a paid order — never from the current role.
 * File delivery is not configured, so authorized buyers receive a clear status
 * message instead of a storage URL.
 */

export async function issueDownloadTicket(
  buyerId: string,
  productId: string,
): Promise<DownloadTicket> {
  const product = await productsRepository.findById(productId);
  if (!product || !product._id) throw notFound("Product not found");
  if (!(await ordersRepository.hasPaidOrder(buyerId, productId))) {
    throw forbidden("You need to purchase this product to download it");
  }
  return {
    url: null,
    expiresIn: 0,
    message:
      "This digital file is currently unavailable for download. The seller must add file delivery storage before it can be downloaded.",
  };
}
