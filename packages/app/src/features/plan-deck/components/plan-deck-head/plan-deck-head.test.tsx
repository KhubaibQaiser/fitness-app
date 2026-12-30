import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { PlanDeckView } from '../../plan-deck-view';

type Box = { render?: 'span' | 'p' | 'h1'; className?: string; children?: ReactNode };
vi.mock('tamagui', () => ({
  Text: ({ render: Tag = 'span', className, children }: Box) => (
    <Tag className={className}>{children}</Tag>
  ),
  View: ({ className, children }: Box) => <section className={className}>{children}</section>,
}));
vi.mock('@gymos/ui', () => ({ GdIcon: ({ name }: { name: string }) => <i data-icon={name} /> }));

const { PlanDeckHead } = await import('./plan-deck-head');

const v: PlanDeckView = {
  heading: 'Version 4',
  chip: { label: 'Draft', tone: 'draft' },
  version: null,
  kcal: '1,890',
  macros: [
    { id: 'protein', kcal: 480, grams: 120 },
    { id: 'carbs', kcal: 780, grams: 195 },
    { id: 'fat', kcal: 630, grams: 70 },
  ],
  fibreG: 28,
  barName: '',
  line: { text: 'The client cannot see this version until you publish.', warn: false },
  liveEnergy: null,
  light: 'clear',
  safety: null,
  refused: null,
  meals: [],
  versions: [],
  keptOut: [],
};
const head = (planLine: { text: string; warn: boolean } | null) =>
  renderToStaticMarkup(
    <PlanDeckHead
      v={v}
      planLine={planLine}
      review={{ label: 'Review and publish', isHeld: false, onPress: () => undefined }}
    />,
  );

it("the plan line stands under the head's own line and above the button (sheets 4, 10 and 11)", () => {
  const h = head({ text: '3 options could not be refitted.', warn: true });
  expect(h).toContain(
    '<section class="pl-w al ln"><i data-icon="alert"></i><span>3 options could not be refitted.</span></section>',
  );
  expect(h.indexOf('until you publish')).toBeLessThan(h.indexOf('could not be refitted'));
  expect(h.indexOf('could not be refitted')).toBeLessThan(h.indexOf('Review and publish'));
});
it('a calm plan line has no mark; without one nothing is drawn', () => {
  expect(head({ text: 'It was opened.', warn: false })).toContain(
    '<p class="pl-w ln">It was opened.</p>',
  );
  expect(head(null)).not.toContain('ln"');
});
