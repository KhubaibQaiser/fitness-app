import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// The segment is read as the markup it draws; its parts and the ui package are stood in for.
vi.mock('react-native', () => ({
  View: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
  Text: ({ children }: { children?: ReactNode }) => <b>{children}</b>,
  StyleSheet: { flatten: (s: unknown) => s },
}));
vi.mock('@gymos/ui', () => ({
  GD_MS: { fade: 140 },
  gdClippedLine: (size: number) => size + 3,
  GdIcon: ({ name, color }: { name: string; color: string }) => (
    <i data-icon={name} data-color={color} />
  ),
  GdTooltip: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));
vi.mock('../../../gd-pressable/gd-pressable', () => ({
  GdPressable: ({
    children,
    contentStyle,
  }: {
    children?: ReactNode;
    contentStyle: Record<string, unknown>;
  }) => <button data-content={JSON.stringify(contentStyle)}>{children}</button>,
}));
vi.mock('../../../gd-dock-badge/gd-dock-badge', () => ({ GdDockBadge: () => null }));
vi.mock('../gd-segment-count/gd-segment-count', () => ({ GdSegmentCount: () => null }));
vi.mock('./use-gd-segment', () => ({
  useGdSegment: () => ({
    spec: { buttonAlign: 'center', buttonMinHeight: 24, buttonRadius: 10, hitSlopY: 10 },
    color: 'ink',
    countColor: 'ink2',
    alertColor: { over: 'over-colour', flag: 'flag-colour' },
    label: {},
    count: {},
  }),
}));

const { GdSegment } = await import('./gd-segment');

const html = (over: Partial<Parameters<typeof GdSegment>[0]> = {}) =>
  renderToStaticMarkup(
    <GdSegment
      variant="range"
      label="B"
      dim={false}
      foot={false}
      active={false}
      semantics="pressed"
      equal={false}
      padX={18}
      gap={4}
      grow={false}
      labelSize={12}
      countHidden={false}
      iconOnly={false}
      onPress={() => undefined}
      onLayout={() => undefined}
      {...over}
    />,
  );

describe('GdSegment alert (Plan 17.6, shared 9.1)', () => {
  it('draws the alert icon after the label in the tone of its kind', () => {
    expect(html({ alert: 'over' })).toContain(
      '<b>B</b><i data-icon="alert" data-color="over-colour">',
    );
    expect(html({ alert: 'flag' })).toContain('data-color="flag-colour"');
  });
  it('draws none without one', () => {
    expect(html()).not.toContain('data-icon="alert"');
  });
});

describe('GdSegment minWidth', () => {
  it('sets the least width on the button when the screen gives one, and nothing otherwise', () => {
    expect(html({ minWidth: 44 })).toContain('&quot;minWidth&quot;:44');
    expect(html()).not.toContain('minWidth');
  });
});

describe('GdSegment minHeight', () => {
  it('replaces the variant’s button height when the screen gives one', () => {
    expect(html({ minHeight: 36 })).toContain('&quot;minHeight&quot;:36');
    expect(html()).toContain('&quot;minHeight&quot;:24');
  });
});

describe('GdSegment with a check and a mark', () => {
  it('draws the check before the label and the mark after it, in one row', () => {
    const drawn = html({ done: true, mark: <i className="dot" />, disabled: true, waits: true });
    expect(drawn).toContain('data-icon="check" data-color="ink"></i><b>B</b><i class="dot"></i>');
    expect(drawn).toContain('&quot;flexDirection&quot;:&quot;row&quot;');
  });
});
