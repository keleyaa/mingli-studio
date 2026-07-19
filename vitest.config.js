import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**', '.worktrees/**'],
    // Name generation is CPU-heavy; bounding file-level parallelism prevents
    // concurrent suites from starving each other and tripping per-test timeouts.
    maxWorkers: 2,
    testTimeout: 20000,
    coverage: {
      reporter: ['text', 'html']
    }
  }
});
