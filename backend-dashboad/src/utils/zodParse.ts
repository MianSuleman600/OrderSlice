// src/utils/zodParse.ts
//
// Validates data against a Zod schema and throws AppError(400) on failure.
// Returns the fully typed, parsed value so you get autocomplete downstream.
//
// The error message includes the field path so the client knows exactly
// which field is invalid without needing to parse a Zod error object.
//
// Usage:
//   const body  = zodParse(loginSchema,     req.body);
//   const query = zodParse(listQuerySchema, req.query);
//   const param = zodParse(uuidSchema,      { id: req.params.id });

import type { ZodSchema, z } from "zod";
import { AppError }           from "./AppError.js";

export function zodParse<T extends ZodSchema>(schema: T, data: unknown): z.infer<T> {
  const result = schema.safeParse(data);

  if (!result.success) {
    const issue   = result.error.issues[0];
    const field   = issue?.path?.join(".") ?? "";
    const message = issue?.message ?? "Invalid input";
    // e.g. "email: Invalid email address"  or just "Password is required"
    throw new AppError(field ? `${field}: ${message}` : message, 400);
  }

  return result.data;
}