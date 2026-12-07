/** The attributes that name or point at an element: a copy of old content must keep none of them (ids would exist twice). */
const IDENTITY = ['id', 'name', 'for', 'aria-labelledby', 'aria-describedby', 'aria-controls'];

/**
 * What holds a secret: a password input (whatever its reveal has made of it), and anything that marks itself
 * with `data-gd-secret`: the password and code inputs, and the digits drawn in the code cells.
 */
export const GD_SECRET_SELECTOR = 'input[type="password"], [data-gd-secret]';

/**
 * Makes a deep copy of old panel content safe to leave on the page for a moment (9.10): no ids, names or
 * references, and nothing secret in it: a typed password sits in an input's `value` attribute and a code in the
 * code input's value and as the text of the cells. A copy never needs a secret; empty fields and cells for
 * 100 ms are not worth a leak.
 */
export const gdStripCopy = (root: Node): void => {
  if (!(root instanceof Element)) return;
  // `Array.from`: the mobile typecheck reads this file without the DOM's iterable types.
  for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
    for (const name of IDENTITY) el.removeAttribute(name);
    if (!el.matches(GD_SECRET_SELECTOR)) continue;
    if (el instanceof HTMLInputElement) {
      el.removeAttribute('value');
      el.value = '';
    } else {
      el.textContent = '';
    }
  }
};
