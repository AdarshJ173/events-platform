import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve("src"),
      // Next.js supplies this guard at build time; under test it is a no-op.
      "server-only": path.resolve("tests/unit/empty.ts"),
    },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    setupFiles: ["tests/unit/setup-db.ts"],
  },
});
