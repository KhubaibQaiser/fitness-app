import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // .test.tsx renders with react-dom (server render, prerender); most components here still need the app.
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    passWithNoTests: true,
  },
});
