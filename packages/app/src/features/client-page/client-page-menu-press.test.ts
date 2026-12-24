import { describe, expect, it, vi } from 'vitest';
import { pressMenuItem } from './client-page-menu-press';
import type { MenuItem } from './client-page-view';

const setup = (handing = false) => {
  const calls: string[] = [];
  const log = (name: string) => vi.fn(() => void calls.push(name));
  let ready = () => calls.push('never asked for');
  const acts = {
    handing,
    closeMenu: log('close'),
    addNote: log('note'),
    openOutside: log('outside'),
    go: log('go'),
    downloadPdf: (close: () => void) => {
      calls.push('pdf');
      ready = () => {
        close();
        return calls.length;
      };
    },
  };
  const press = (item: Partial<MenuItem> & Pick<MenuItem, 'id'>) => {
    pressMenuItem({ label: '', icon: 'dl', ...item }, acts);
  };
  return { calls, press, fileIsReady: () => ready() };
};

describe('pressing a row of the More menu (5.11)', () => {
  it('keeps the menu open for the PDF until the file is ready', () => {
    const { calls, press, fileIsReady } = setup();
    press({ id: 'pdf' });
    expect(calls).toEqual(['pdf']);
    fileIsReady();
    expect(calls).toEqual(['pdf', 'close']);
  });
  it('closes the menu first, then hands over to the note sheet', () => {
    const { calls, press } = setup();
    press({ id: 'note' });
    expect(calls).toEqual(['close', 'note']);
  });
  it('closes the menu, then goes', () => {
    const { calls, press } = setup();
    press({ id: 'plan', href: '/plan' });
    press({ id: 'whatsapp', href: 'https://wa.me/1' });
    expect(calls).toEqual(['close', 'go', 'close', 'outside']);
  });
  it('does nothing while the menu is leaving for the sheet, or on a row that cannot run', () => {
    const leaving = setup(true);
    leaving.press({ id: 'plan', href: '/plan' });
    expect(leaving.calls).toEqual([]);
    const { calls, press } = setup();
    press({ id: 'pdf', disabled: true });
    expect(calls).toEqual([]);
  });
});
