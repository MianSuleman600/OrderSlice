// src/lib/logger.ts
//
// Structured JSON logger — replaces scattered console.log calls with
// leveled, structured output suitable for production log aggregation.
//
// Uses pino when available, falls back to console-based structured output.
// 
// Usage:
//   import { logger } from "../lib/logger.js";
//   logger.info({ shopId, orderId }, "Order created");
//   logger.error({ err, userId }, "Payment failed");

import { env } from "../config/env.js";

// ── Logger interface ────────────────────────────────────────────────────────

export interface Logger {
  debug(msg: string): void;
  debug(obj: Record<string, unknown>, msg: string): void;
  info(msg: string): void;
  info(obj: Record<string, unknown>, msg: string): void;
  warn(msg: string): void;
  warn(obj: Record<string, unknown>, msg: string): void;
  error(msg: string): void;
  error(obj: Record<string, unknown>, msg: string): void;
  fatal(msg: string): void;
  fatal(obj: Record<string, unknown>, msg: string): void;
  child(bindings: Record<string, unknown>): Logger;
}

// ── Console-based structured logger (built-in, no dependencies) ─────────────

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, fatal: 50 } as const;
const MIN_LEVEL = env.isDev ? LEVELS.debug : LEVELS.info;

function redact(value: unknown, seen = new WeakSet<object>()): unknown {
  if (typeof value === "string") return value.replace(/data:image\/[^\s"]+/gi, "[image redacted]").replace(/https?:\/\/[^\s"<>]+/gi, url => /[?&](token|signature|sig|x-amz-signature)=/i.test(url) || url.includes("/object/sign/") ? "[signed URL redacted]" : url);
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) return "[binary redacted]";
  if (!value || typeof value !== "object") return value;
  if (seen.has(value)) return "[circular]";
  seen.add(value);
  if (value instanceof Error) return { name: value.name, message: redact(value.message, seen) };
  if (Array.isArray(value)) return value.map(entry => redact(entry, seen));
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, /^(buffer|file|files|rawBody|signedUrl)$/i.test(key) ? "[redacted]" : redact(entry, seen)]));
}

function formatEntry(
  level: keyof typeof LEVELS,
  objOrMsg: string | Record<string, unknown>,
  msg?: string,
): string {
  const data: Record<string, unknown> = typeof objOrMsg === "string"
    ? { msg: objOrMsg }
    : { ...objOrMsg, msg: msg ?? "" };

  data.msg = redact(data.msg);
  data.level     = level;
  data.timestamp = new Date().toISOString();

  if (env.isDev) {
    // Human-readable for development
    const { msg: message, level: lvl, timestamp, ...rest } = data;
    const extra = Object.keys(rest).length > 0 ? ` ${JSON.stringify(redact(rest))}` : "";
    return `[${timestamp}] ${String(lvl).toUpperCase().padEnd(5)} ${message}${extra}`;
  }

  // JSON for production (parseable by log aggregators)
  return JSON.stringify(redact(data));
}

function createConsoleLogger(bindings: Record<string, unknown> = {}): Logger {
  const log = (
    level: keyof typeof LEVELS,
    objOrMsg: string | Record<string, unknown>,
    msg?: string,
  ) => {
    if (LEVELS[level] < MIN_LEVEL) return;

    const mergedObj = typeof objOrMsg === "string"
      ? { ...bindings }
      : { ...bindings, ...objOrMsg };

    const finalMsg = typeof objOrMsg === "string" ? objOrMsg : (msg ?? "");
    const output   = formatEntry(level, mergedObj, finalMsg);

    if (level === "error" || level === "fatal") {
      console.error(output);
    } else if (level === "warn") {
      console.warn(output);
    } else {
      console.log(output);
    }
  };

  return {
    debug(objOrMsg: string | Record<string, unknown>, msg?: string) { log("debug", objOrMsg, msg); },
    info(objOrMsg: string | Record<string, unknown>, msg?: string)  { log("info",  objOrMsg, msg); },
    warn(objOrMsg: string | Record<string, unknown>, msg?: string)  { log("warn",  objOrMsg, msg); },
    error(objOrMsg: string | Record<string, unknown>, msg?: string) { log("error", objOrMsg, msg); },
    fatal(objOrMsg: string | Record<string, unknown>, msg?: string) { log("fatal", objOrMsg, msg); },
    child: (childBindings: Record<string, unknown>) =>
      createConsoleLogger({ ...bindings, ...childBindings }),
  } as Logger;
}

// ── Export ───────────────────────────────────────────────────────────────────

export const logger: Logger = createConsoleLogger();
