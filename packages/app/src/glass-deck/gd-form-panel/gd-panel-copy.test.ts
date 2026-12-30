// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { GD_SECRET_SELECTOR, gdStripCopy } from './gd-panel-copy';

const identity = ['id', 'name', 'for', 'aria-labelledby', 'aria-describedby', 'aria-controls'];

const field = (type: string, value: string, marked = false) => {
  const el = document.createElement('input');
  el.type = type;
  el.setAttribute('value', 'rendered fixture');
  el.value = value;
  if (marked) el.setAttribute('data-gd-secret', 'true');
  return el;
};

describe('a copy of old panel content (doc 9.10)', () => {
  it('loses every id, name and reference, on the root and below', () => {
    const root = document.createElement('section');
    const child = root.appendChild(document.createElement('label'));
    for (const node of [root, child])
      for (const attribute of identity) node.setAttribute(attribute, 'old');
    gdStripCopy(root);
    for (const node of [root, child])
      for (const attribute of identity) expect(node.hasAttribute(attribute)).toBe(false);
  });

  it('empties password, revealed password, and code inputs in both the attribute and property', () => {
    const root = document.createElement('section');
    const password = root.appendChild(field('password', 'typed fixture'));
    const revealed = root.appendChild(field('text', 'revealed fixture', true));
    const code = root.appendChild(field('text', '123456', true));
    const email = root.appendChild(field('email', 'dummy@example.test'));
    gdStripCopy(root);
    for (const input of [password, revealed, code]) {
      expect(input.hasAttribute('value')).toBe(false);
      expect(input.value).toBe('');
    }
    expect(email.getAttribute('value')).toBe('rendered fixture');
    expect(email.value).toBe('dummy@example.test');
  });

  it('empties only the marked code text', () => {
    const root = document.createElement('section');
    const digit = root.appendChild(document.createElement('span'));
    digit.setAttribute('data-gd-secret', 'true');
    digit.textContent = '7';
    const label = root.appendChild(document.createElement('span'));
    label.textContent = 'Verification code';
    gdStripCopy(root);
    expect(digit.textContent).toBe('');
    expect(label.textContent).toBe('Verification code');
  });

  it('ignores a node that is not an element', () => {
    const text = document.createTextNode('old panel');
    expect(() => gdStripCopy(text)).not.toThrow();
    expect(text.data).toBe('old panel');
  });

  it('names what counts as a secret: a password input, and anything that carries the mark', () => {
    expect(GD_SECRET_SELECTOR).toBe('input[type="password"], [data-gd-secret]');
  });
});
