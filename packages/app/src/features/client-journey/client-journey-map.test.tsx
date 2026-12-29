import { renderToStaticMarkup } from 'react-dom/server';
import { TamaguiProvider } from 'tamagui';
import { describe, expect, it, vi } from 'vitest';
import { config } from '@gymos/ui/tamagui-config';
import type { JourneyNode } from './client-journey';
import { ClientJourneyMap } from './client-journey-map';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({ useRouter: () => ({}) }));

const journeyNode = (
  kind: JourneyNode['kind'],
  overrides: Partial<JourneyNode> = {},
): JourneyNode => ({
  id: kind,
  kind,
  state: 'past',
  title: kind,
  date: '2026-12-01',
  weightKg: null,
  projected: false,
  detail: null,
  ...overrides,
});

const renderJourney = (nodes: JourneyNode[]) =>
  renderToStaticMarkup(
    <TamaguiProvider config={config} defaultTheme="light">
      <ClientJourneyMap nodes={nodes} weightUnit="kg" chrome="page" />
    </TamaguiProvider>,
  );

describe('Client Journey rendering', () => {
  it.each([
    { kind: 'TARGET', glyph: '<circle' },
    { kind: 'MILESTONE', glyph: '<circle' },
    { kind: 'CHECK_IN', glyph: 'd="M20 6 9 17l-5-5"' },
    { kind: 'START', glyph: 'd="M22 12h-2.48' },
    { kind: 'CURRENT', glyph: 'd="M22 12h-2.48' },
    { kind: 'NEXT_CHECK_IN', glyph: 'd="M22 12h-2.48' },
  ] satisfies { kind: JourneyNode['kind']; glyph: string }[])(
    'draws the 12px marker glyph for $kind',
    ({ kind, glyph }) => {
      const html = renderJourney([journeyNode(kind)]);
      const [marker] = html.match(/<svg\b.*?<\/svg>/g) ?? [];
      expect(marker).toContain('width="12"');
      expect(marker).toContain('height="12"');
      expect(marker).toContain('stroke="var(--actionText)"');
      expect(marker).toContain(glyph);
    },
  );

  it('keeps the linked card, accessible labels, ordered metrics, and stagger sequence', () => {
    const html = renderJourney([
      journeyNode('CHECK_IN', {
        title: 'First check-in',
        href: '/clients/example/check-ins/first',
        weightKg: 82.5,
        actualWeeklyDeltaKg: 0.25,
        expectedWeeklyDeltaKg: -0.5,
        adherenceScore: 8,
      }),
      journeyNode('NEXT_CHECK_IN', { title: 'Next check-in', state: 'future' }),
    ]);

    expect(html).toMatch(
      /gymos-motion-enter[^>]*><a[^>]*href="\/clients\/example\/check-ins\/first"[^>]*>.*accessibilityLabel="First check-in, Dec 1, 2026, 82.5 kg, Completed"/,
    );
    expect(html).toContain('accessibilityLabel="Plan adherence 8 out of 10" role="img"');
    expect(html).toMatch(
      />Weight<.*>82\.5<.*>kg<.*>Actual<.*>\+0\.25<.*>kg\/wk<.*>Expected<.*>-0\.5<.*>kg\/wk</,
    );
    expect(html).toMatch(
      />View check-in<.*<\/a>.*<svg[^>]*stroke="var\(--textMuted\)"[^>]*>.*gymos-motion-stagger-1[^>]*>.*accessibilityLabel="Next check-in, Dec 1, 2026"/,
    );
  });
});
