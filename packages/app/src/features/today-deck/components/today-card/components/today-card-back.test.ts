import { createElement, type CSSProperties, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { GLASS_DECK_COLORS } from '@gymos/ui/glass-deck-colors';
import type { DeckClient } from '../../../today-deck-data';
import { TodayCardBack } from './today-card-back';

vi.mock('react-native', () => ({
  Text: ({ children }: { children: ReactNode }) => createElement('span', null, children),
  View: ({ children, style }: { children: ReactNode; style: CSSProperties }) =>
    createElement('div', { style }, children),
}));
vi.mock('../../../../../glass-deck/gd-text', () => ({ gdText: () => ({}) }));
vi.mock('../../today-wells', () => ({
  TodayWells: () => createElement('div', { 'data-wells': 'true' }),
}));

const client: DeckClient = {
  id: 'c1',
  name: 'Demo client 1',
  kind: 'flag',
  days: null,
  figure: null,
  reason: '',
  peek: '',
  href: '/clients/c1',
  startsCheckIn: false,
  weights: [],
  unit: 'kg',
  lastNote: null,
  earlierNotes: [],
  weighIns: [],
  plan: null,
};

describe("the card's back (Today 3.7; both drawings' `.side.b`: a column, gap 8)", () => {
  it('keeps 8 px between the 36 px strip and the wells, so the first well starts 44 under the card top', () => {
    const html = renderToStaticMarkup(
      createElement(TodayCardBack, {
        client,
        c: GLASS_DECK_COLORS.dark,
        short: {
          noNote: false,
          noReason: false,
          backNoSecondNote: false,
          backThreeWeighIns: false,
          backNoPlan: false,
          backNoNotes: false,
        },
      }),
    );
    const [strip] = html.split('>');
    expect(strip).toContain('height:36px');
    expect(strip).toContain('margin-bottom:8px');
    expect(html).toContain('<span>Demo client 1</span></div><div data-wells="true">');
  });
});
