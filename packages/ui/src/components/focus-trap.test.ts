import { describe, expect, it, vi } from 'vitest';
import { trapTab } from './focus-trap';

type Stop = { id: string };
const stop = (id: string): Stop => ({ id });
const dialogOf = (stops: Stop[], selector = vi.fn()) => ({
  querySelectorAll: (q: string) => {
    selector(q);
    return stops;
  },
  contains: (el: unknown) => el === dialog || stops.includes(el as Stop),
});
let dialog: ReturnType<typeof dialogOf>;
const el = (d: unknown) => d as HTMLElement;

describe('the Tab trap (F6 N5, and the sheet)', () => {
  it('counts a contenteditable as a stop', () => {
    const selector = vi.fn();
    dialog = dialogOf([stop('a')], selector);
    trapTab(el(dialog), null, false);
    expect(selector.mock.calls[0]?.[0]).toContain('[contenteditable="true"]');
  });
  it('with the dialog itself focused, Shift-Tab goes to the last stop and Tab is left to the browser', () => {
    const [a, b] = [stop('a'), stop('b')];
    dialog = dialogOf([a, b]);
    expect(trapTab(el(dialog), el(dialog) as unknown as Element, true)).toBe(b);
    expect(trapTab(el(dialog), el(dialog) as unknown as Element, false)).toBeNull();
  });
  it('wraps over the stops that can be seen: a hidden first or last stop does not break the wrap', () => {
    const [hiddenFirst, a, b, hiddenLast] = [stop('h1'), stop('a'), stop('b'), stop('h2')];
    dialog = dialogOf([hiddenFirst, a, b, hiddenLast]);
    const seen = (e: Element) => !(e as unknown as Stop).id.startsWith('h');
    expect(trapTab(el(dialog), b as unknown as Element, false, seen)).toBe(a);
    expect(trapTab(el(dialog), a as unknown as Element, true, seen)).toBe(b);
  });
  it('with no stop that can be seen, the dialog keeps the focus', () => {
    dialog = dialogOf([stop('h')]);
    expect(trapTab(el(dialog), null, false, () => false)).toBe(dialog);
  });
});
