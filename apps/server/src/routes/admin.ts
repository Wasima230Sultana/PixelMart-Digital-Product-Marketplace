import { Router } from "express";
import { verifyAdmin } from "../auth/verify.js";
import { activate, create, deactivate, list, update } from "../controllers/category.controller.js";
import {
  approve,
  archive,
  list as listProducts,
  reject,
  remove,
} from "../controllers/moderation.controller.js";
import { confirmPayment } from "../controllers/order.controller.js";
import { moderate as removeReview } from "../controllers/review.controller.js";
import {
  updateRole as updateUserRole,
  updateStatus as updateUserStatus,
} from "../controllers/admin-user.controller.js";
import {
  allApplications,
  approveApplication,
  rejectApplication,
} from "../controllers/seller-application.controller.js";
import { asyncRoute } from "../lib/async-route.js";

export const adminRouter = Router();
adminRouter.use(verifyAdmin);

adminRouter.get("/categories", asyncRoute(list));
adminRouter.post("/categories", asyncRoute(create));
adminRouter.patch("/categories/:id", asyncRoute(update));
adminRouter.delete("/categories/:id", asyncRoute(deactivate));
adminRouter.post("/categories/:id/activate", asyncRoute(activate));

adminRouter.get("/applications", asyncRoute(allApplications));
adminRouter.post("/applications/:id/approve", asyncRoute(approveApplication));
adminRouter.post("/applications/:id/reject", asyncRoute(rejectApplication));

adminRouter.get("/products", asyncRoute(listProducts));
adminRouter.post("/products/:id/approve", asyncRoute(approve));
adminRouter.post("/products/:id/reject", asyncRoute(reject));
adminRouter.post("/products/:id/archive", asyncRoute(archive));
adminRouter.delete("/products/:id", asyncRoute(remove));
adminRouter.post("/reviews/:id/remove", asyncRoute(removeReview));
adminRouter.patch("/users/:id/role", asyncRoute(updateUserRole));
adminRouter.patch("/users/:id/status", asyncRoute(updateUserStatus));
adminRouter.post("/orders/:id/confirm-payment", asyncRoute(confirmPayment));
