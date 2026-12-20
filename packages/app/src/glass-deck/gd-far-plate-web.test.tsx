import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { GdFarPlate } from '../../../ui/src/glass-deck/gd-far-plate';

// The web far plate read as the markup it draws: each view a span carrying its style.
vi.mock('react-native', () => ({
  View: ({ children, style }: { children?: ReactNode; style?: unknown }) => (
    <span data-style={JSON.stringify(style)}>{children}</span>
  ),
}));
vi.mock('react-native-svg', () => ({
  __esModule: true,
  default: ({ children }: { children?: ReactNode }) => <svg>{children}</svg>,
  Defs: ({ children }: { children?: ReactNode }) => <defs>{children}</defs>,
  LinearGradient: ({ children }: { children?: ReactNode }) => <g>{children}</g>,
  Stop: () => <i />,
  Rect: () => <b />,
}));

const draw = (props: { edge?: boolean }) =>
  renderToStaticMarkup(<GdFarPlate look="glass" radius={22} {...props} />);

describe('the far plate on web: its 1 px edge (shared 9.16, 9.41)', () => {
  it('draws the edge by default, the same markup as asking for it, so every caller is unchanged', () => {
    expect(draw({})).toContain('borderWidth');
    expect(draw({})).toBe(draw({ edge: true }));
  });

  it('draws no edge with edge={false} (9.41: the help button has no edge or shadow)', () => {
    expect(draw({ edge: false })).not.toContain('borderWidth');
  });
});
