import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts', 'tests/database/**/*.test.ts'], testTimeout: 20_000, hookTimeout: 30_000 },
});
