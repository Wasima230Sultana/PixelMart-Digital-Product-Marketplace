import type { ApplicationStatus, ProductStatus } from "./constants.js";
import type { PublicSeller } from "./catalog.js";

/** Internal management views. storage keys and emails are never public. */

export type AdminProductFilter = ProductStatus | "archived";

export interface SellerProductView {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  price: number;
  currency: string;
  categoryId: string;
  tags: string[];
  coverImageUrl?: string;
  galleryImageUrls: string[];
  asset: { fileName: string; mimeType: string; sizeBytes: number };
  status: ProductStatus;
  rejectionReason?: string;
  averageRating: number;
  reviewCount: number;
  salesCount: number;
  isActive: boolean;
  createdAt: string;
  submittedAt?: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface AdminProductView extends SellerProductView {
  seller: PublicSeller;
  categoryName: string;
}

export interface SellerApplicationView {
  id: string;
  storeName: string;
  description: string;
  contactEmail: string;
  status: ApplicationStatus;
  rejectionReason?: string;
  submittedAt: string;
  reviewedAt?: string;
}

export interface AdminApplicationView extends SellerApplicationView {
  applicant: { id: string; displayName: string; email: string };
}

export interface AdminCategoryView {
  id: string;
  name: string;
  slug: string;
  description?: string;
  parentId?: string;
  imageUrl?: string;
  isActive: boolean;
  productCount: number;
}

export interface UploadTicket {
  fileKey: string;
  uploadUrl: string | null;
  method: "PUT";
  expiresIn: number;
}
