/**
 * Tamagui runs in runtime mode (no optimizing compiler): the @tamagui/next-plugin
 * webpack loader is incompatible with Next 16's Turbopack builds. The compiler is
 * an optional optimization (ADR-0003); revisit when tamagui ships Turbopack support.
 */

const TURNSTILE = 'https://challenges.cloudflare.com';
const CONTENT_RULES = [
  `script-src 'self' 'unsafe-inline' ${TURNSTILE}`,
  `frame-src ${TURNSTILE}`,
  "connect-src 'self' https://us.i.posthog.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Standalone layout is for Docker/VM (`apps/web/Dockerfile`). Vercel sets
  // VERCEL=1 and expects default Next output + NFT traces; standalone makes
  // onBuildComplete look for missing `.next/next-server.js.nft.json`.
  ...(process.env.VERCEL ? {} : { output: 'standalone' }),
  // Stop `next dev` from rewriting apps/web/AGENTS.md on every run; the repo-root
  // AGENTS.md is the agent contract.
  agentRules: false,
  // next dev only serves its client runtime to localhost. The preview tunnel and
  // 127.0.0.1 are otherwise blocked, so the page stays as static HTML.
  allowedDevOrigins: ['127.0.0.1', '*.trycloudflare.com'],
  // ADR-0028 Decision 1 (W4): static shells; Partial Prefetching keeps one prefetched App Shell per route.
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: {
    environment: { enablePreserveExistingMemoizationGuarantees: true },
  },
  transpilePackages: [
    'react-native',
    'react-native-web',
    'react-native-svg',
    'react-native-gesture-handler',
    'tamagui',
    '@gymos/platform',
    '@gymos/ui',
    '@gymos/app',
    '@gymos/contracts',
    '@gymos/core',
    'solito',
  ],
  // React Native libraries (Gesture Handler) read Metro's `__DEV__` global at module load; without it
  // every page under the shell's Gesture Handler root throws a ReferenceError during server render.
  compiler: {
    define: { __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production') },
  },
  turbopack: {
    // React Native libraries (Gesture Handler) ship their browser code as `.web.js`
    // beside native-only files; without this Turbopack parses the native ones and fails.
    resolveExtensions: [
      '.web.tsx',
      '.web.ts',
      '.web.jsx',
      '.web.js',
      '.tsx',
      '.ts',
      '.jsx',
      '.js',
      '.mjs',
      '.json',
    ],
    resolveAlias: {
      'react-native': 'react-native-web',
      'react-native-svg': '@tamagui/react-native-svg',
    },
  },
  // Same-origin API proxy: local/dev → localhost; PaaS → API_ORIGIN (the Vercel API);
  // VM prod still uses Caddy for the public hostname.
  // The only redirects the server makes; the signed-in gate is the head script (ADR-0028 Decision 2, W2).
  // `/signed-out` is the old sign-out address: it only continues to /login and changes no cookie, so a
  // router prefetch of it cannot end a session (ADR-0029 Z5, ADR-0028 probe P7).
  async redirects() {
    return [
      { source: '/enter', destination: '/login', permanent: true },
      { source: '/signed-out', destination: '/login', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'Content-Security-Policy-Report-Only', value: CONTENT_RULES },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        ],
      },
    ];
  },
  async rewrites() {
    const api = process.env.API_ORIGIN ?? 'http://localhost:8080';
    return [
      { source: '/v1/:path*', destination: `${api}/v1/:path*` },
      { source: '/gate/:path*', destination: `${api}/gate/:path*` },
      { source: '/health/:path*', destination: `${api}/health/:path*` },
    ];
  },
};

export default nextConfig;
