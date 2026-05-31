import type { Request, Response, NextFunction } from "express";
import { resolveShopContext } from "../utils/requestContext.js";


export const shopContextMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    resolveShopContext(req);
    next();
  } catch (error) {
    next(error);
  }
};