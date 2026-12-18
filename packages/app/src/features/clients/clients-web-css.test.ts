import { describe, expect, it, vi } from 'vitest';
import { gdVar } from '../../../../ui/src/glass-deck/web-vars';

vi.mock('@gymos/ui', () => ({ gdVar }));

const { clientsWebCss } = await import('./clients-web-css');

describe("the roster's focus rings (shared 12; clients prototype lines 63, 64, 105, 138, 151, 161)", () => {
  const css = clientsWebCss();
  it('default: 2 px `focus`, 3 px inside the control, one rule on the theme variable for both themes', () => {
    expect(css).toContain(
      '.gd-clients [role=button]:not([data-gd-button-ring]):focus-visible,.gd-clients [role=link]:not([data-gd-button-ring]):focus-visible{outline:2px solid var(--gd-focus);outline-offset:-3px;}',
    );
    expect(css).not.toMatch(/gd-clients-(light|dark)/);
  });
  it('a chip: 2 px inside', () => {
    expect(css).toContain(
      '.gd-clients [role=group] [role=button]:focus-visible{outline-offset:-2px;}',
    );
  });
  it("a row: 2 px inside, on the row's radius of 20", () => {
    expect(css).toContain(
      '.gd-clients [role=listitem] [role=button]:focus-visible{outline-offset:-2px;border-radius:20px;}',
    );
  });
  it('the order button: 2 px inside its 44 px well', () => {
    expect(css).toContain(
      '.gd-clients [role=button][aria-label^="Order:"]:focus-visible{outline-offset:-2px;}',
    );
  });
  it('the clear button: round, 8 px inside its 44 px target', () => {
    expect(css).toContain(
      '.gd-clients [aria-label="Clear search"]:focus-visible{outline-offset:-8px;border-radius:50%;}',
    );
  });
  it("a note's primary button: `on-lens`, 4 px inside", () => {
    expect(css).toContain(
      '.gd-clients [role=status] [role=button]:focus-visible{outline-color:var(--gd-on-lens);outline-offset:-4px;}',
    );
  });
  it('leaves a button that rings itself alone ("New client", the shared header button)', () => {
    expect(css).not.toContain('[role=heading]');
    expect(css).toContain('.gd-clients [role=link]:not([data-gd-button-ring]):focus-visible');
    expect(css).toContain('.gd-clients [role=button]:not([data-gd-button-ring]):focus-visible');
  });
  it('the special rings come after the default, which has the same weight as the order rule', () => {
    expect(css.indexOf('[role=button][aria-label^="Order:"]')).toBeGreaterThan(
      css.indexOf('outline-offset:-3px'),
    );
  });
});
