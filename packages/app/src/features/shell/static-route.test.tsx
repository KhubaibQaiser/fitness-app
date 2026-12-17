import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StaticRoute } from './static-route';

describe('StaticRoute', () => {
  it('draws its children under a pattern that is a route of the map', () => {
    expect(
      renderToString(
        <StaticRoute pattern="/clients/[clientId]/plan">
          <p>Skeleton</p>
        </StaticRoute>,
      ),
    ).toContain('Skeleton');
  });

  // A typo would match no row, or a looser row, and draw the wrong chrome without a sign.
  it.each(['/clients/[clientId]/plans', '/clients/c-1/plan', 'clients/[clientId]/plan'])(
    'throws on %s, which names no route of the map',
    (pattern) => {
      expect(() =>
        renderToString(
          <StaticRoute pattern={pattern}>
            <p>Skeleton</p>
          </StaticRoute>,
        ),
      ).toThrow(/route map/);
    },
  );
});
