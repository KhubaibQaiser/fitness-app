import { describe, expect, it } from 'vitest';
import nextConfig from '../next.config.mjs';

describe('the headers of every web page (ADR-0029 T2)', () => {
  it('are sent on every path', async () => {
    expect(await nextConfig.headers?.()).toEqual([
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ]);
  });
});
