import { defineConfig } from 'vitest/config';

// apps/web's tsconfig keeps JSX for Next (`preserve`), so the app's own .tsx files need the automatic runtime here.
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    include: ['lib/**/*.test.ts', 'components/**/*.test.tsx'],
    passWithNoTests: true,
    testTimeout: 20_000,
    server: { deps: { inline: ['react-native-enriched-html'] } },
  },
});
