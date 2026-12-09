import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'node',
    include: ['server/tests/**/*.test.js'],
    env: { NODE_ENV: 'test', JWT_SECRET: 'test-secret-test-secret-test-secret-123', GEMINI_API_KEY: '' },
  },
});
