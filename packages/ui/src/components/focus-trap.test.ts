// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { trapTab } from './focus-trap';

const dialogOf = (...stops: HTMLElement[]) => {
  const dialog = document.createElement('dialog');
  dialog.append(...stops);
  return dialog;
};

const isVisible = (element: HTMLElement) => !element.hidden;

describe('the Tab trap (F6 N5, and the sheet)', () => {
  it('counts a contenteditable as a stop', () => {
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    const dialog = dialogOf(editable);

    expect(trapTab(dialog, null, false)).toBe(editable);
  });

  it('with the dialog itself focused, Shift-Tab goes to the last stop and Tab is left to the browser', () => {
    const first = document.createElement('button');
    const last = document.createElement('button');
    const dialog = dialogOf(first, last);

    expect(trapTab(dialog, dialog, true)).toBe(last);
    expect(trapTab(dialog, dialog, false)).toBeNull();
  });

  it('wraps over the stops that can be seen: a hidden first or last stop does not break the wrap', () => {
    const hiddenFirst = document.createElement('button');
    hiddenFirst.hidden = true;
    const first = document.createElement('button');
    const last = document.createElement('button');
    const hiddenLast = document.createElement('button');
    hiddenLast.hidden = true;
    const dialog = dialogOf(hiddenFirst, first, last, hiddenLast);

    expect(trapTab(dialog, last, false, isVisible)).toBe(first);
    expect(trapTab(dialog, first, true, isVisible)).toBe(last);
  });

  it('with no stop that can be seen, the dialog keeps the focus', () => {
    const hidden = document.createElement('button');
    hidden.hidden = true;
    const dialog = dialogOf(hidden);

    expect(trapTab(dialog, null, false, isVisible)).toBe(dialog);
  });
});
