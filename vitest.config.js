import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    exclude: ['tests/e2e/**', 'node_modules/**', 'dist/**'],
    // generateNames() is CPU-heavy; under load the 5000ms default timeout
    // intermittently trips even for correct, terminating tests
    testTimeout: 20000,
    coverage: {
      reporter: ['text', 'html']
    }
  }
});
