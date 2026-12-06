import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],

    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      reporter: ["text", "html", "json-summary"],
      reportsDirectory: "./coverage",

      thresholds: {
        statements: 80,
        branches: 90,
        functions: 85,
        lines: 80,
      },
    },
  },
});
