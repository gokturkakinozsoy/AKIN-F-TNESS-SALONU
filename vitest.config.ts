import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/unit/vitest.setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    globals: false,
    css: false,
  },
});
