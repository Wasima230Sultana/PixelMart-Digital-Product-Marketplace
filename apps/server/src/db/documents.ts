import type { ObjectId } from "mongodb";
import type {
  ApplicationStatus,
  OrderStatus,
  ProductStatus,
  ReviewStatus,
  Role,
  UserStatus,
} from "@pixelmart/shared";

export interface SellerProfile {
  storeName: string;
  description?: string;
  contactEmail: string;
  approvedAt?: Date;
}

export interface UserDocument {
  _id?: ObjectId;
  authUserId: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  phone?: string;
  bio?: string;
  role: Role;
  status: UserStatus;
  sellerProfile?: SellerProfile;
  createdAt: Date;
  updatedAt: Date;
}

export interface CategoryDocument {
  _id?: ObjectId;
  name: string;
  slug: string;
  description?: string;
  parentId?: ObjectId;
  imageUrl?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DigitalAsset {
  fileKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface ProductDocument {
  _id?: ObjectId;
  sellerId: ObjectId;
  categoryId: ObjectId;
  title: string;
  slug: string;
  shortDescription: string;
  description: string;
  price: number;
  currency: string;
  coverImageUrl?: string;
  galleryImageUrls: string[];
  tags: string[];
  digitalAsset: DigitalAsset;
  status: ProductStatus;
  rejectionReason?: string;
  reviewedBy?: ObjectId;
  reviewedAt?: Date;
  averageRating: number;
  reviewCount: number;
  salesCount: number;
  isActive: boolean;
  createdAt: Date;
  submittedAt?: Date;
  updatedAt: Date;
  publishedAt?: Date;
}

export interface SellerApplicationDocument {
  _id?: ObjectId;
  userId: ObjectId;
  storeName: string;
  description: string;
  contactEmail: string;
  status: ApplicationStatus;
  reviewedBy?: ObjectId;
  reviewedAt?: Date;
  rejectionReason?: string;
  submittedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface OrderItem {
  productId: ObjectId;
  slug?: string;
  sellerId: ObjectId;
  title: string;
  price: number;
  currency: string;
  fileName: string;
}

export interface OrderDocument {
  _id?: ObjectId;
  orderNumber: string;
  buyerId: ObjectId;
  items: OrderItem[];
  subtotal: number;
  total: number;
  currency: string;
  status: OrderStatus;
  paymentProvider: "stripe";
  paymentIntentId?: string;
  checkoutSessionId?: string;
  /** Admin who initiated the Stripe-verified payment confirmation, if applicable. */
  adminConfirmedBy?: string;
  /** One key per item (`buyerId:productId`); array for multi-item carts. */
  purchaseKey: string | string[];
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface ReviewDocument {
  _id?: ObjectId;
  productId: ObjectId;
  buyerId: ObjectId;
  orderId: ObjectId;
  rating: number;
  title?: string;
  body: string;
  status: ReviewStatus;
  moderationReason?: string;
  createdAt: Date;
  updatedAt: Date;
}
