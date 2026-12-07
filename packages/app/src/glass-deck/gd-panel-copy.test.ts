import { describe, expect, it, vi } from 'vitest';

/** An element with a tag, attributes and text; `matches` evaluates the real selector string (comma list of `tag[attr="v"]` and `[attr]`). */
class FakeElement {
  removed: string[] = [];
  children: FakeElement[] = [];
  textContent = '';
  constructor(
    readonly tag = 'div',
    public attrs: Record<string, string> = {},
  ) {}
  removeAttribute(name: string) {
    this.removed.push(name);
    this.attrs = Object.fromEntries(Object.entries(this.attrs).filter(([key]) => key !== name));
  }
  querySelectorAll() {
    return this.children;
  }
  matches(selector: string) {
    return selector.split(',').some((part) => {
      const m = /^\s*([a-z]*)\[([\w-]+)(?:="([^"]*)")?\]\s*$/.exec(part);
      if (m === null) throw new Error(`the fake only reads tag[attr] and tag[attr="v"]: ${part}`);
      const [, tag, attr, value] = m;
      if (tag !== '' && tag !== this.tag) return false;
      return (
        attr !== undefined &&
        attr in this.attrs &&
        (value === undefined || this.attrs[attr] === value)
      );
    });
  }
}
class FakeInput extends FakeElement {
  value = 'hunter2';
  constructor(attrs: Record<string, string> = {}) {
    super('input', attrs);
  }
}
vi.stubGlobal('Element', FakeElement);
vi.stubGlobal('HTMLInputElement', FakeInput);

describe('a copy of old panel content (doc 9.10)', () => {
  it('loses every id, name and reference, on the root and below', async () => {
    const { gdStripCopy } = await import('./gd-panel-copy');
    const root = new FakeElement();
    const child = new FakeElement();
    root.children = [child];
    gdStripCopy(root as never);
    for (const el of [root, child])
      expect(el.removed).toEqual(
        expect.arrayContaining([
          'id',
          'name',
          'for',
          'aria-labelledby',
          'aria-describedby',
          'aria-controls',
        ]),
      );
  });

  it('empties a password input, a revealed one that carries the mark, and the code input: attribute and property', async () => {
    const { gdStripCopy } = await import('./gd-panel-copy');
    const root = new FakeElement();
    const password = new FakeInput({ type: 'password', value: 'hunter2' });
    const revealed = new FakeInput({ type: 'text', 'data-gd-secret': 'true', value: 'hunter2' });
    const code = new FakeInput({ type: 'text', 'data-gd-secret': 'true', value: '123456' });
    const email = new FakeInput({ type: 'email', value: 'a@b.c' });
    root.children = [password, revealed, code, email];
    gdStripCopy(root as never);
    for (const secret of [password, revealed, code]) {
      expect(secret.removed).toContain('value');
      expect(secret.value).toBe('');
    }
    expect(email.removed).not.toContain('value');
    expect(email.value).toBe('hunter2');
  });

  it('empties the digits drawn in the code cells, and only the marked ones', async () => {
    const { gdStripCopy } = await import('./gd-panel-copy');
    const root = new FakeElement();
    const digit = new FakeElement('div', { 'data-gd-secret': 'true' });
    digit.textContent = '7';
    const label = new FakeElement('div');
    label.textContent = 'Verification code';
    root.children = [digit, label];
    gdStripCopy(root as never);
    expect(digit.textContent).toBe('');
    expect(label.textContent).toBe('Verification code');
  });

  it('ignores a node that is not an element', async () => {
    const { gdStripCopy } = await import('./gd-panel-copy');
    expect(() => {
      gdStripCopy({} as never);
    }).not.toThrow();
  });
  it('names what counts as a secret: a password input, and anything that carries the mark', async () => {
    const { GD_SECRET_SELECTOR } = await import('./gd-panel-copy');
    expect(GD_SECRET_SELECTOR).toBe('input[type="password"], [data-gd-secret]');
  });
});
