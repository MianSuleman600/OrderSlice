import type { Request, Response, NextFunction } from "express";


export const asyncHandler =
  <TReq extends Request>(
    fn: (
      req: TReq,
      res: Response,
      next: NextFunction
    ) => Promise<any>
  ) =>
  (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    Promise.resolve(fn(req as TReq, res, next)).catch(next);
  };