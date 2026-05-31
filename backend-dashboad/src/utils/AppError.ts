// src/utils/AppError.ts
//
// Rich error class hierarchy — each subclass carries the correct HTTP status
// code and a machine-readable `code` string for frontend consumption.
//
// The `isOperational` flag distinguishes expected errors (bad input, auth
// failure) from unexpected crashes (null pointer, DB connection lost).
// The global error middleware uses this to decide whether to expose the
// message to the client or return a generic "something went wrong".

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly status: "fail" | "error";
  public readonly code: string;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: number,
    code?: string,
  ) {
    super(message);
    this.statusCode    = statusCode;
    this.status        = `${statusCode}`.startsWith("4") ? "fail" : "error";
    this.code          = code ?? this.deriveCode(statusCode);
    this.isOperational = true;

    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, this.constructor);
  }

  private deriveCode(statusCode: number): string {
    const map: Record<number, string> = {
      400: "BAD_REQUEST",
      401: "UNAUTHORIZED",
      403: "FORBIDDEN",
      404: "NOT_FOUND",
      409: "CONFLICT",
      422: "UNPROCESSABLE_ENTITY",
      429: "RATE_LIMIT",
      500: "INTERNAL_ERROR",
      503: "SERVICE_UNAVAILABLE",
    };
    return map[statusCode] ?? "UNKNOWN_ERROR";
  }
}

// ── Specific error subclasses ────────────────────────────────────────────────

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 400, "VALIDATION_ERROR");
  }
}

export class AuthenticationError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, "AUTHENTICATION_ERROR");
  }
}

export class AuthorizationError extends AppError {
  constructor(message = "Access denied") {
    super(message, 403, "AUTHORIZATION_ERROR");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 409, "CONFLICT");
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests") {
    super(message, 429, "RATE_LIMIT");
  }
}

export class DatabaseError extends AppError {
  constructor(message = "Database operation failed") {
    super(message, 503, "DATABASE_ERROR");
  }
}