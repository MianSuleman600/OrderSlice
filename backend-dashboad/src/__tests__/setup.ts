// Global test setup — runs before every test file.
// Silences logger output during tests so stdout stays readable.

import { vi } from "vitest";

// Silence structured logger — tests shouldn't print JSON to stdout
vi.mock("../lib/logger.js", () => ({
  logger: {
    child: () => ({
      info:  vi.fn(),
      warn:  vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
    }),
    info:  vi.fn(),
    warn:  vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));
