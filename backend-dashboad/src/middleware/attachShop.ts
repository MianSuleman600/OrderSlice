// backend/src/middleware/attachShop.ts

import type { Request, Response, NextFunction } from "express";
import { prisma } from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";

declare global {
  namespace Express {
    interface Request {
      shopId?: string;
      authUser?: {
        id: string;
        email?: string | null;
      };
    }
  }
}

export const attachShop = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  if (!req.authUser?.id) {
    return next(new AppError("Unauthorized", 401));
  }

  const shop = await prisma.shop.findFirst({
    where: {
      owner: {
        userId: req.authUser.id,
      },
      status: "active",
    },
    select: { id: true },
  });

  if (!shop) {
    return next(new AppError("No active shop found for this account", 403));
  }

  req.shopId = shop.id;

  return next();
};