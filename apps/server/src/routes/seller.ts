import { Router } from "express";
import { verifySeller } from "../auth/verify.js";
import {
  archive,
  create,
  get,
  list,
  submit,
  update,
} from "../controllers/seller-product.controller.js";
import { signUpload } from "../controllers/upload.controller.js";
import { asyncRoute } from "../lib/async-route.js";

/** Every write re-checks ownership in the service, regardless of this guard. */
export const sellerRouter = Router();
sellerRouter.use(verifySeller);

sellerRouter.post("/uploads/sign", asyncRoute(signUpload));

sellerRouter.post("/products", asyncRoute(create));
sellerRouter.get("/products", asyncRoute(list));
sellerRouter.get("/products/:id", asyncRoute(get));
sellerRouter.patch("/products/:id", asyncRoute(update));
sellerRouter.post("/products/:id/submit", asyncRoute(submit));
sellerRouter.delete("/products/:id", asyncRoute(archive));
