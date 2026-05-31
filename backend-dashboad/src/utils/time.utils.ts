// src/utils/time.utils.ts
//
// Timezone-aware service window helpers.
// Uses the built-in Intl API — no external date libraries needed.

/**
 * Get the current time-of-day in minutes (0–1439) for a given IANA timezone.
 * Falls back to UTC if the timezone identifier is invalid.
 *
 * Example: 11:30 AM → 690
 */
export function getCurrentMinutesInTimezone(timezone: string): number {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour:     "numeric",
      minute:   "numeric",
      hour12:   false,
    });

    const parts = formatter.formatToParts(now);
    const hour   = Number(parts.find((p) => p.type === "hour")?.value   ?? 0);
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);

    return hour * 60 + minute;
  } catch {
    // Invalid timezone — fall back to server local time
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }
}

/**
 * Check whether the shop is currently within its operating window.
 *
 * Handles overnight windows (e.g. 18:00–02:00) correctly.
 * Returns `true` if opening/closing are not set (permissive default).
 */
export function isShopOpenNow(
  openingMinutes: number | null | undefined,
  closingMinutes: number | null | undefined,
  timezone:       string = "UTC",
): boolean {
  if (openingMinutes == null || closingMinutes == null) return true;

  const current = getCurrentMinutesInTimezone(timezone);

  // Same open/close = 24 hours
  if (openingMinutes === closingMinutes) return true;

  // Normal window (e.g. 11:00–23:00)
  if (openingMinutes < closingMinutes) {
    return current >= openingMinutes && current < closingMinutes;
  }

  // Overnight window (e.g. 18:00–02:00)
  return current >= openingMinutes || current < closingMinutes;
}
