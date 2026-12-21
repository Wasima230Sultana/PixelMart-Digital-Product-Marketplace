import type {
  AdminApplicationView,
  ApplicationStatus,
  SellerApplicationView,
} from "@pixelmart/shared";
import type { SellerApplicationDocument, UserDocument } from "../db/documents.js";
import { conflict, notFound } from "../lib/errors.js";
import { toIdString, toObjectId } from "../lib/ids.js";
import { sellerApplicationsRepository } from "../repositories/seller-applications.repository.js";
import { usersRepository } from "../repositories/users.repository.js";
import { requireRole } from "./access.js";

export interface ApplicationInput {
  storeName: string;
  description: string;
  contactEmail: string;
}

type Decision = "approve" | "reject";

const UNKNOWN_USER: UserDocument = {
  authUserId: "",
  email: "unknown@example.com",
  displayName: "Former user",
  role: "buyer",
  status: "active",
  createdAt: new Date(0),
  updatedAt: new Date(0),
};

const iso = (value?: Date): string | undefined =>
  value ? new Date(value).toISOString() : undefined;

export function toApplicationView(doc: SellerApplicationDocument): SellerApplicationView {
  return {
    id: toIdString(doc._id ?? doc.userId),
    storeName: doc.storeName,
    description: doc.description,
    contactEmail: doc.contactEmail,
    status: doc.status,
    ...(doc.rejectionReason ? { rejectionReason: doc.rejectionReason } : {}),
    submittedAt: new Date(doc.submittedAt).toISOString(),
    ...(doc.reviewedAt ? { reviewedAt: iso(doc.reviewedAt) } : {}),
  };
}

function toAdminView(
  doc: SellerApplicationDocument,
  applicant?: UserDocument,
): AdminApplicationView {
  const user = applicant ?? UNKNOWN_USER;
  return {
    ...toApplicationView(doc),
    applicant: {
      id: toIdString(doc.userId),
      displayName: user.displayName,
      email: user.email,
    },
  };
}

/** Buyers submit once; resubmission updates the pending/rejected document. */
export async function submitApplication(
  userId: string,
  input: ApplicationInput,
): Promise<SellerApplicationView> {
  await requireRole(userId, "buyer");

  const existing = await sellerApplicationsRepository.findByUserId(userId);
  if (existing?.status === "approved") throw conflict("You are already an approved seller");

  const now = new Date();
  if (existing?._id) {
    const id = toIdString(existing._id);
    await sellerApplicationsRepository.updateById(
      id,
      { ...input, status: "pending", submittedAt: now },
      ["rejectionReason", "reviewedBy", "reviewedAt"],
    );
    const updated = await sellerApplicationsRepository.findById(id);
    return toApplicationView(updated ?? existing);
  }

  const document: SellerApplicationDocument = {
    userId: toObjectId(userId),
    ...input,
    status: "pending",
    submittedAt: now,
    createdAt: now,
    updatedAt: now,
  };
  return toApplicationView(await sellerApplicationsRepository.create(document));
}

export async function getMyApplication(userId: string): Promise<SellerApplicationView | null> {
  await requireRole(userId, "buyer");
  const doc = await sellerApplicationsRepository.findByUserId(userId);
  return doc ? toApplicationView(doc) : null;
}

export async function listApplications(
  adminId: string,
  status?: ApplicationStatus,
): Promise<AdminApplicationView[]> {
  await requireRole(adminId, "admin");
  const docs = await sellerApplicationsRepository.findAll(status);
  const users = await usersRepository.findByIds(docs.map((doc) => doc.userId));
  const byId = new Map(
    users.flatMap((user) => {
      const id = user._id?.toHexString();
      return id ? [[id, user] as const] : [];
    }),
  );
  return docs.map((doc) => toAdminView(doc, byId.get(toIdString(doc.userId))));
}

/** Approval also promotes the applicant; rejection keeps a visible reason. */
export async function reviewApplication(
  adminId: string,
  id: string,
  decision: Decision,
  reason?: string,
): Promise<AdminApplicationView> {
  await requireRole(adminId, "admin");
  const doc = await sellerApplicationsRepository.findById(id);
  if (!doc || !doc._id) throw notFound("Application not found");
  if (doc.status !== "pending") throw conflict("This application has already been reviewed");

  const applicant = await usersRepository.findById(toIdString(doc.userId));
  if (!applicant) throw notFound("Applicant no longer exists");

  const now = new Date();
  const reviewer = toObjectId(adminId);

  if (decision === "approve") {
    if (applicant.role !== "buyer") throw conflict("Applicant is not a buyer");
    const promoted = await usersRepository.approveSeller(toIdString(doc.userId), {
      storeName: doc.storeName,
      description: doc.description,
      contactEmail: doc.contactEmail,
      approvedAt: now,
    });
    if (!promoted) throw conflict("Applicant role changed; reload and try again");
    await sellerApplicationsRepository.updateById(
      id,
      { status: "approved", reviewedBy: reviewer, reviewedAt: now },
      ["rejectionReason"],
    );
  } else {
    await sellerApplicationsRepository.updateById(
      id,
      {
        status: "rejected",
        reviewedBy: reviewer,
        reviewedAt: now,
        ...(reason ? { rejectionReason: reason } : {}),
      },
      reason ? [] : ["rejectionReason"],
    );
  }

  const updated = await sellerApplicationsRepository.findById(id);
  return toAdminView(updated ?? doc, applicant);
}
