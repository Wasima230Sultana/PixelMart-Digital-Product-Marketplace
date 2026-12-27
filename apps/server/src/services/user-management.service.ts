import type { Role } from "@pixelmart/shared";
import { conflict, notFound } from "../lib/errors.js";
import { toIdString } from "../lib/ids.js";
import { usersRepository } from "../repositories/users.repository.js";
import { requireRole } from "./access.js";

export async function changeUserRole(
  adminId: string,
  userId: string,
  role: Role,
): Promise<{ id: string; role: Role }> {
  await requireRole(adminId, "admin");
  const user = await usersRepository.findById(userId);
  if (!user?._id) throw notFound("User not found");
  if (user.role === role) return { id: toIdString(user._id), role };

  if (user.role === "admin" && user.status === "active" && role !== "admin") {
    const activeAdminCount = await usersRepository.countActiveAdmins();
    if (activeAdminCount <= 1) {
      throw conflict("Cannot demote the only active Admin account");
    }
  }

  if (!(await usersRepository.changeRoleIfCurrent(userId, user.role, role))) {
    throw conflict("User role changed; refresh and try again");
  }
  return { id: toIdString(user._id), role };
}

export async function changeUserStatus(
  adminId: string,
  userId: string,
  status: "active" | "suspended",
): Promise<{ id: string; status: "active" | "suspended" }> {
  await requireRole(adminId, "admin");
  const user = await usersRepository.findById(userId);
  if (!user?._id) throw notFound("User not found");
  if (user.status === status) return { id: toIdString(user._id), status };
  if (user.status === "pending") {
    throw conflict("Pending accounts cannot be blocked or unblocked");
  }

  if (user.role === "admin" && user.status === "active" && status === "suspended") {
    const activeAdminCount = await usersRepository.countActiveAdmins();
    if (activeAdminCount <= 1) {
      throw conflict("Cannot block the only active Admin account");
    }
  }

  if (!(await usersRepository.setStatusIfCurrent(userId, user.status, status))) {
    throw conflict("User status changed; refresh and try again");
  }
  return { id: toIdString(user._id), status };
}
