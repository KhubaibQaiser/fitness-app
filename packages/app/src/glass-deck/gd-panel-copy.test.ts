import { describe, expect, it, vi } from 'vitest';

class FakeElement {
  removed: string[] = [];
  children: FakeElement[] = [];
  constructor(private readonly secret = false) {}
  removeAttribute(name: string) {
    this.removed.push(name);
  }
  querySelectorAll() {
    return this.children;
  }
  matches() {
    return this.secret;
  }
}
class FakeInput extends FakeElement {
  value = 'hunter2';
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
  it('loses the value of a secret input: the attribute and the property', async () => {
    const { gdStripCopy } = await import('./gd-panel-copy');
    const root = new FakeElement();
    const password = new FakeInput(true);
    const email = new FakeInput(false);
    root.children = [password, email];
    gdStripCopy(root as never);
    expect(password.removed).toContain('value');
    expect(password.value).toBe('');
    expect(email.removed).not.toContain('value');
    expect(email.value).toBe('hunter2');
  });
  it('ignores a node that is not an element', async () => {
    const { gdStripCopy } = await import('./gd-panel-copy');
    expect(() => {
      gdStripCopy({} as never);
    }).not.toThrow();
  });
});
