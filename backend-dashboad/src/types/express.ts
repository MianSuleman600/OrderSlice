//H:\OrderSlice\backend-dashboad\src\types\express.ts
import type { Request, Response, NextFunction } from "express";

export type TypedRequestHandler<
  P = any,
  ResBody = any,
  ReqBody = any,
  ReqQuery = any
> = (
  req: Request<P, ResBody, ReqBody, ReqQuery>,
  res: Response,
  next: NextFunction
) => Promise<void> | void;