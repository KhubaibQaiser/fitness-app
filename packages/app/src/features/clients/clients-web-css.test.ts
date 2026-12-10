import { describe, expect, it, vi } from 'vitest';

vi.mock('@gymos/ui', () => ({
  GLASS_DECK_COLORS: {
    light: { focus: '#0c1f23', onLens: '#ffffff' },
    dark: { focus: '#f4f8f7', onLens: '#0c1f23' },
  },
}));

const { clientsWebCss } = await import('./clients-web-css');

describe("the roster's focus rings (shared 12; clients prototype lines 63, 64, 105, 138, 151, 161)", () => {
  const css = clientsWebCss();
  it('default: 2 px `focus`, 3 px inside the control, in each theme', () => {
    expect(css).toContain(
      '.gd-clients-light [role=button]:not([data-gd-button-ring]):focus-visible,.gd-clients-light [role=link]:not([data-gd-button-ring]):focus-visible{outline:2px solid #0c1f23;outline-offset:-3px;}',
    );
    expect(css).toContain(
      '.gd-clients-dark [role=button]:not([data-gd-button-ring]):focus-visible,.gd-clients-dark [role=link]:not([data-gd-button-ring]):focus-visible{outline:2px solid #f4f8f7;outline-offset:-3px;}',
    );
  });
  it('a chip: 2 px inside', () => {
    expect(css).toContain(
      '.gd-clients-light [role=group] [role=button]:focus-visible{outline-offset:-2px;}',
    );
  });
  it("a row: 2 px inside, on the row's radius of 20", () => {
    expect(css).toContain(
      '.gd-clients-light [role=listitem] [role=button]:focus-visible{outline-offset:-2px;border-radius:20px;}',
    );
  });
  it('the sort button: 3 px outside', () => {
    expect(css).toContain(
      '.gd-clients-light [aria-label^="Order:"]:focus-visible{outline-offset:3px;}',
    );
  });
  it('the clear button: round, 8 px inside its 44 px target', () => {
    expect(css).toContain(
      '.gd-clients-light [aria-label="Clear search"]:focus-visible{outline-offset:-8px;border-radius:50%;}',
    );
  });
  it("a note's primary button: `on-lens`, 4 px inside", () => {
    expect(css).toContain(
      '.gd-clients-light [role=status] [role=button]:focus-visible{outline-color:#ffffff;outline-offset:-4px;}',
    );
  });
  it('leaves a button that rings itself alone ("New client", the shared header button)', () => {
    expect(css).not.toContain('[role=heading]');
    expect(css).toContain('.gd-clients-light [role=link]:not([data-gd-button-ring]):focus-visible');
    expect(css).toContain(
      '.gd-clients-dark [role=button]:not([data-gd-button-ring]):focus-visible',
    );
  });
  it('the special rings come after the default, which has the same weight as the sort rule', () => {
    expect(css.indexOf('[aria-label^="Order:"]')).toBeGreaterThan(
      css.indexOf('outline-offset:-3px'),
    );
  });
});
