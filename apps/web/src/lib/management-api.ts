import type {
  AdminApplicationView,
  AdminCategoryView,
  AdminProductFilter,
  AdminProductView,
  AllowedAssetMimeType,
  ApplicationStatus,
  Role,
  SellerApplicationView,
  SellerProductView,
  UploadTicket,
} from "@pixelmart/shared";
import { apiDelete, apiGet, apiPatch, apiPost } from "./api";
import { queryString } from "./public-api";

export interface SellerApplicationInput {
  storeName: string;
  description: string;
  contactEmail: string;
}

export interface DigitalAssetInput {
  fileKey: string;
  fileName: string;
  mimeType: AllowedAssetMimeType;
  sizeBytes: number;
}

export interface ProductInput {
  categoryId: string;
  title: string;
  shortDescription: string;
  description: string;
  price: number;
  tags: string[];
  coverImageUrl?: string;
  galleryImageUrls: string[];
  digitalAsset: DigitalAssetInput;
}

export type ProductPatch = Partial<ProductInput>;

const encode = (value: string): string => encodeURIComponent(value);

export const sellerApplicationApi = {
  mine: () => apiGet<SellerApplicationView | null>("/api/seller-applications/me"),
  submit: (input: SellerApplicationInput) =>
    apiPost<SellerApplicationView>("/api/seller-applications", input),
};

export const sellerProductApi = {
  list: () => apiGet<SellerProductView[]>("/api/seller/products"),
  get: (id: string) => apiGet<SellerProductView>(`/api/seller/products/${encode(id)}`),
  create: (input: ProductInput) => apiPost<SellerProductView>("/api/seller/products", input),
  update: (id: string, patch: ProductPatch) =>
    apiPatch<SellerProductView>(`/api/seller/products/${encode(id)}`, patch),
  submit: (id: string) => apiPost<SellerProductView>(`/api/seller/products/${encode(id)}/submit`),
  archive: (id: string) => apiDelete<{ id: string }>(`/api/seller/products/${encode(id)}`),
};

export const uploadApi = {
  sign: (input: { fileName: string; mimeType: AllowedAssetMimeType; sizeBytes: number }) =>
    apiPost<UploadTicket>("/api/seller/uploads/sign", input),
};

export const adminApi = {
  categories: () => apiGet<AdminCategoryView[]>("/api/admin/categories"),
  createCategory: (input: {
    name: string;
    slug: string;
    description?: string;
    parentId?: string;
    imageUrl?: string;
  }) => apiPost<AdminCategoryView>("/api/admin/categories", input),
  updateCategory: (id: string, patch: { name?: string; slug?: string }) =>
    apiPatch<AdminCategoryView>(`/api/admin/categories/${encode(id)}`, patch),
  deactivateCategory: (id: string) =>
    apiDelete<{ id: string }>(`/api/admin/categories/${encode(id)}`),
  activateCategory: (id: string) =>
    apiPost<{ id: string }>(`/api/admin/categories/${encode(id)}/activate`),

  applications: (status?: ApplicationStatus) =>
    apiGet<AdminApplicationView[]>(`/api/admin/applications${queryString({ status })}`),
  approveApplication: (id: string, reason?: string) =>
    apiPost<AdminApplicationView>(`/api/admin/applications/${encode(id)}/approve`, { reason }),
  rejectApplication: (id: string, reason?: string) =>
    apiPost<AdminApplicationView>(`/api/admin/applications/${encode(id)}/reject`, { reason }),

  products: (status?: AdminProductFilter) =>
    apiGet<AdminProductView[]>(`/api/admin/products${queryString({ status })}`),
  approveProduct: (id: string) =>
    apiPost<AdminProductView>(`/api/admin/products/${encode(id)}/approve`),
  rejectProduct: (id: string, reason: string) =>
    apiPost<AdminProductView>(`/api/admin/products/${encode(id)}/reject`, { reason }),
  archiveProduct: (id: string) =>
    apiPost<{ id: string }>(`/api/admin/products/${encode(id)}/archive`),
  deleteProduct: (id: string) => apiDelete<{ id: string }>(`/api/admin/products/${encode(id)}`),
  changeUserRole: (id: string, role: Role) =>
    apiPatch<{ id: string; role: Role }>(`/api/admin/users/${encode(id)}/role`, { role }),
  changeUserStatus: (id: string, status: "active" | "suspended") =>
    apiPatch<{ id: string; status: "active" | "suspended" }>(
      `/api/admin/users/${encode(id)}/status`,
      { status },
    ),
};
