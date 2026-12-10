import { describe, expect, it } from 'vitest';
import { clientsKey, type ClientsKeyEvent } from './clients-keys';

const press = (key: string, over: Partial<ClientsKeyEvent> = {}): ClientsKeyEvent => ({
  key,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  isComposing: false,
  on: 'page',
  ...over,
});

describe('clientsKey (design.md 8.2)', () => {
  it('"/" focuses the search', () => {
    expect(clientsKey(press('/'))).toBe('search');
    expect(clientsKey(press('/', { on: 'control' }))).toBe('search');
  });
  it('"/" is typed, not taken, in the search or any other field', () => {
    expect(clientsKey(press('/', { on: 'search' }))).toBeNull();
    expect(clientsKey(press('/', { on: 'field' }))).toBeNull();
  });
  it.each(['metaKey', 'ctrlKey', 'altKey', 'isComposing'] as const)(
    'nothing acts with %s',
    (mod) => {
      for (const key of ['/', 'ArrowDown', 'ArrowUp', 'Enter'])
        expect(clientsKey(press(key, { [mod]: true }))).toBeNull();
    },
  );
  it('the arrows move through the list, also from the search, never from another field', () => {
    expect(clientsKey(press('ArrowDown'))).toBe('next');
    expect(clientsKey(press('ArrowUp', { on: 'search' }))).toBe('previous');
    expect(clientsKey(press('ArrowDown', { on: 'control' }))).toBe('next');
    expect(clientsKey(press('ArrowDown', { on: 'field' }))).toBeNull();
  });
  it("Enter opens with nothing focused; on a control it is the control's own, and in the search the field's submit", () => {
    expect(clientsKey(press('Enter'))).toBe('open');
    expect(clientsKey(press('Enter', { on: 'search' }))).toBeNull();
    expect(clientsKey(press('Enter', { on: 'control' }))).toBeNull();
    expect(clientsKey(press('Enter', { on: 'field' }))).toBeNull();
  });
  it('Escape in the search clears it, then leaves it', () => {
    expect(clientsKey(press('Escape', { on: 'search' }))).toBe('escape');
    expect(clientsKey(press('Escape'))).toBeNull();
  });
});
