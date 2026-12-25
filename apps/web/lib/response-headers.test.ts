import { describe, expect, it } from 'vitest';
import nextConfig from '../next.config.mjs';

describe('the headers of every web page (ADR-0029 T2)', () => {
  it('are sent on every path', async () => {
    expect(await nextConfig.headers?.()).toEqual([
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          {
            key: 'Content-Security-Policy-Report-Only',
            value: [
              "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
              'frame-src https://challenges.cloudflare.com',
              "connect-src 'self' https://eu.i.posthog.com",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join('; '),
          },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        ],
      },
    ]);
  });
});
