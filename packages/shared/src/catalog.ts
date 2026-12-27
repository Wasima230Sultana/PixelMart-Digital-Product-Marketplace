/** Public, API-safe shapes. Internal ids, file keys and emails never leave the server. */

import type { FileTypeFilter } from "./constants.js";
import type { ReviewStatus } from "./constants.js";

export interface PublicSeller {
  id: string;
  name: string;
  storeName: string;
  avatarUrl?: string;
}

export interface CategorySummary {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  productCount: number;
}

export interface ProductSummary {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  price: number;
  currency: string;
  coverImageUrl?: string;
  tags: string[];
  fileType: FileTypeFilter;
  averageRating: number;
  reviewCount: number;
  salesCount: number;
  createdAt: string;
  seller: PublicSeller;
}

export interface ReviewSummary {
  id: string;
  productId: string;
  productTitle?: string;
  productSlug?: string;
  buyerName: string;
  rating: number;
  title?: string;
  body: string;
  createdAt: string;
}

export interface OwnReviewSummary extends ReviewSummary {
  status: ReviewStatus;
  moderationReason?: string;
}

export interface ProductDetail extends ProductSummary {
  description: string;
  galleryImageUrls: string[];
  categoryName: string;
  reviews: ReviewSummary[];
  isOwned: boolean;
  hasReviewed: boolean;
  myReview?: OwnReviewSummary;
}

export interface ProductListResponse {
  items: ProductSummary[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface HighlightsResponse {
  featured: ProductSummary[];
  trending: ProductSummary[];
}

export interface CreatorSummary {
  id: string;
  name: string;
  storeName: string;
  description?: string;
  avatarUrl?: string;
  productCount: number;
  averageRating: number;
}
