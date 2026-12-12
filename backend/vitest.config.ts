import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 15000,
    coverage: { reporter: ['text', 'lcov', 'html'], reportsDirectory: '../test-reports/coverage', include: ['src/**/*.ts'] },
  },
});
