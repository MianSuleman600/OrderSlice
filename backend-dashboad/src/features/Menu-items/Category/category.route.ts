import { Router } from "express";
import { asyncHandler } from "../../../utils/asyncHandler.js";
import * as categoryController from "../Category/category.controller.js";

const router = Router();


router.post(
  "/categories",
  asyncHandler(categoryController.createCategory)
);


router.patch(
  "/categories/:categoryId",
  asyncHandler(categoryController.updateCategory)
);


router.delete(
  "/categories/:categoryId",
  asyncHandler(categoryController.deleteCategory)


);


router.get("/categories", asyncHandler(categoryController.getCategories));
router.get("/categories/:categoryId", asyncHandler(categoryController.getCategory));

export default router;