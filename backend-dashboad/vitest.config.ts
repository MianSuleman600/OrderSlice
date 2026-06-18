import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.ts"],
    setupFiles: ["src/__tests__/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "html"],
      include: ["src/**/*.ts"],
      exclude: [
        "src/**/*.test.ts",
        "src/types/**",
        "src/__tests__/**",
        "generated/**",
      ],
      thresholds: {
        lines: 40,
        functions: 40,
        branches: 35,
      },
    },
  },
  resolve: {
    // Vitest resolves .js imports as .ts — required for nodenext projects
    extensions: [".ts", ".js", ".json"],
  },
});
