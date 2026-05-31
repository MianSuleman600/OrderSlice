// src/core/realtime/shopBroadcast.ts
//
// Realtime event broadcasting via Supabase Realtime API.
//
// Improvements over the original:
//   • Retry logic with exponential backoff (up to 3 attempts)
//   • Structured logging via the logger module
//   • Env config from centralized env.ts
//   • Graceful degradation when Supabase is not configured

import { env } from "../../config/env.js";
import { logger } from "../../lib/logger.js";

type ShopBroadcastPayload = Record<string, unknown>;

const MAX_RETRIES   = 3;
const BASE_DELAY_MS = 500;
const TIMEOUT_MS    = 5_000;

const log = logger.child({ module: "realtime" });

/**
 * Broadcasts a realtime event to all clients subscribed to a shop channel.
 *
 * Fire-and-forget — never throws, never blocks the caller.
 * Retries up to 3 times with exponential backoff on transient failures.
 */
export async function broadcastShopEvent(
  shopId:  string,
  event:   string,
  payload: ShopBroadcastPayload,
): Promise<void> {
  if (!env.supabase.url || !env.supabase.serviceRoleKey) {
    return;
  }

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(`${env.supabase.url}/realtime/v1/api/broadcast`, {
        method: "POST",
        headers: {
          "Content-Type":  "application/json",
          apikey:          env.supabase.serviceRoleKey,
          Authorization:   `Bearer ${env.supabase.serviceRoleKey}`,
        },
        body: JSON.stringify({
          messages: [
            {
              topic: `realtime:shop:${shopId}`,
              event,
              payload,
            },
          ],
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (res.ok) {
        return; // Success — exit retry loop
      }

      // Non-retryable HTTP errors (4xx)
      if (res.status >= 400 && res.status < 500) {
        log.warn(
          { shopId, event, status: res.status, attempt },
          `Broadcast rejected (non-retryable) — ${res.status}`,
        );
        return;
      }

      // Server error (5xx) — retry with backoff
      log.warn(
        { shopId, event, status: res.status, attempt },
        `Broadcast failed — retrying (${attempt}/${MAX_RETRIES})`,
      );
    } catch (err) {
      // Network/timeout error — retry with backoff
      if (attempt === MAX_RETRIES) {
        log.error(
          { shopId, event, attempt, err: err instanceof Error ? err.message : String(err) },
          "Broadcast failed — all retries exhausted",
        );
        return;
      }

      log.warn(
        { shopId, event, attempt },
        `Broadcast error — retrying (${attempt}/${MAX_RETRIES})`,
      );
    }

    // Exponential backoff: 500ms, 1000ms, 2000ms
    const delay = BASE_DELAY_MS * Math.pow(2, attempt - 1);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

/**
 * Convenience wrappers for common broadcast events.
 */
export const ShopEvents = {
  orderCreated(shopId: string, order: Record<string, unknown>) {
    broadcastShopEvent(shopId, "order:created", { order });
  },

  orderStatusUpdated(shopId: string, orderId: string, status: string) {
    broadcastShopEvent(shopId, "order:status_updated", { orderId, status });
  },

  inventoryAlert(shopId: string, itemId: string, alertType: string) {
    broadcastShopEvent(shopId, "inventory:alert", { itemId, alertType });
  },

  notificationCreated(shopId: string, notification: Record<string, unknown>) {
    broadcastShopEvent(shopId, "notification:created", { notification });
  },
} as const;
