import { describe, expect, it } from 'vitest';
import { docSection } from '../doc-section';
import {
  GD_TOKEN,
  gdInitials,
  gdPopSegments,
  gdTokenLook,
  gdVisibleTokens,
  type GdTokenClient,
} from './gd-avatar-logic';

const doc = docSection('### 9.4');

describe('token numbers match the doc', () => {
  it('sizes, badge, check and pop', () => {
    expect(doc).toContain(`${GD_TOKEN.phone} px round disc`);
    expect(doc).toContain(`${GD_TOKEN.badge} px \`lens\` badge`);
    expect(doc).toContain(`(−${-GD_TOKEN.badgeOut} px out)`);
    expect(doc).toContain(`a check (${GD_TOKEN.checkSize} px)`);
    expect(doc).toContain(`Today's file draws a ${GD_TOKEN.desktop} px disc`);
    expect(doc).toContain(`scale bump to ${GD_TOKEN.popScale} at 35% over ${GD_TOKEN.popMs} ms`);
    expect(doc).toContain(`scales from .4 on the control spring over ${GD_TOKEN.iconMs} ms`);
    expect(doc).toContain(`over ${GD_TOKEN.stateMs} ms`);
  });
  it('the pop runs 147 ms then 273 ms', () => {
    expect(doc).toContain('1 → 1.16 over 147 ms, then 1.16 → 1 over 273 ms');
    expect(gdPopSegments()).toEqual([147, 273]);
  });
});

describe('initials', () => {
  it.each([
    ['Ada Lovelace', 'AL'],
    ['ada king lovelace', 'AL'],
    ['  Mary   Ann  Smith ', 'MS'],
    ['Cher', 'CH'],
    ['x', 'X'],
    ['élodie dupont', 'ÉD'],
    ['Adnan (Demo)', 'AD'],
    ['Demo client 12', 'D1'],
    ['Sara —', 'SA'],
  ])('%s gives %s', (name, expected) => expect(gdInitials(name)).toBe(expected));
  it.each(['?', '   ', '- . -', '🙂', ''])(
    'a name with no letter or digit ("%s") has none',
    (name) => expect(gdInitials(name)).toBeNull(),
  );
  it.each([
    ['عائشہ خان', 'عخ'],
    ['محمد', 'مح'],
    ['王小明', '王小'],
    ['007', '00'],
  ])('%s gives %s', (name, expected) => expect(gdInitials(name)).toBe(expected));
});

describe('the "+N" rule', () => {
  const mk = (n: number, done: number[] = [], current?: number): GdTokenClient[] =>
    Array.from({ length: n }, (_, i) => ({
      id: `c${i}`,
      done: done.includes(i),
      ...(i === current ? { current: true } : {}),
    }));
  it('shows six and counts the hidden to-do clients', () => {
    const { shown, more } = gdVisibleTokens(mk(12));
    expect(shown).toHaveLength(6);
    expect(more).toBe(6);
  });
  it('draws no "+N" at six or fewer', () => expect(gdVisibleTokens(mk(6)).more).toBe(0));
  it('puts to-do before done and the current client first', () => {
    const { shown } = gdVisibleTokens(mk(8, [0, 1], 7));
    expect(shown.map((c) => c.id)).toEqual(['c7', 'c2', 'c3', 'c4', 'c5', 'c6']);
  });
  it('does not count hidden done clients', () => {
    expect(gdVisibleTokens(mk(9, [6, 7, 8])).more).toBe(0);
  });
});

describe('state looks', () => {
  it('done fills with lens and swaps initials for the check', () => {
    expect(gdTokenLook('done')).toMatchObject({
      fill: 'lens',
      text: 'onLens',
      showCheck: true,
      showInitials: false,
      showBadge: false,
    });
  });
  it('a quiet done token (the cleared day) is g1 with an ink-2 check', () => {
    expect(gdTokenLook('done', true)).toMatchObject({ fill: 'g1', text: 'ink2', showCheck: true });
    expect(gdTokenLook('todo', true)).toMatchObject({ fill: 'g1', text: 'ink' });
  });
  it('loading is field with an edge ring and nothing drawn', () => {
    expect(gdTokenLook('loading')).toMatchObject({
      fill: 'field',
      ring: 'edge',
      showInitials: false,
      showBadge: false,
    });
  });
});
