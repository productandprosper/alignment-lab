import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Tests must be runnable with `pnpm test` WITHOUT any live cloud service.
    // The Note store is exercised against an in-memory Postgres (pg-mem), so no
    // DATABASE_URL, no Railway, and no Clerk are required for the local suite.
    globals: false,
  },
});
