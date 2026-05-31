import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import BannersService from "./banners.service.js";
import {
  createBannerSchema,
  getBannersQuerySchema,
  updateBannerSchema,
} from "./banners.schema.js";

export const createBanner = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = createBannerSchema.parse({
    shopId: req.shopId,
    ...req.body,
  });

  const banner = await BannersService.createBanner(parsed);
  res.status(201).json(banner);
};

export const getBanners = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const query = getBannersQuerySchema.parse(req.query);
  const banners = await BannersService.getBanners(req.shopId, query);

  res.status(200).json(banners);
};

export const getBannerById = async (
  req: Request<{ bannerId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const banner = await BannersService.getBannerById(req.shopId, req.params.bannerId);
  res.status(200).json(banner);
};

export const updateBanner = async (
  req: Request<{ bannerId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = updateBannerSchema.parse(req.body);
  const banner = await BannersService.updateBanner(req.shopId, req.params.bannerId, parsed);

  res.status(200).json(banner);
};

export const deleteBanner = async (
  req: Request<{ bannerId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  await BannersService.deleteBanner(req.shopId, req.params.bannerId);
  res.status(204).send();
};
