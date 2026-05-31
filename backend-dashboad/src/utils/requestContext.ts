// src/utils/requestContext.ts
import type { Request } from "express";
import { AppError } from "./AppError.js";

export const resolveShopContext = (req: Request): string => {
  const userShopId = req.user?.shopId;

  if (userShopId) {
    req.shopId      = userShopId;   // ← what controllers check
    req.shopContext = userShopId;   // ← keep for backwards compat
    return userShopId;
  }

  const headerShopId = req.header("x-shop-id");

  if (!headerShopId) {
    throw new AppError("Missing shopId", 400);
  }

  if (headerShopId.length < 5) {
    throw new AppError("Invalid shopId", 400);
  }

  req.shopId      = headerShopId;
  req.shopContext = headerShopId;
  return headerShopId;
};