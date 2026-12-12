import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Test files share one file-backed SQLite database, so they must not reset it concurrently.
    fileParallelism: false,
    testTimeout: 15000,
    coverage: { reporter: ['text', 'lcov', 'html'], reportsDirectory: '../test-reports/coverage', include: ['src/**/*.ts'] },
  },
});
