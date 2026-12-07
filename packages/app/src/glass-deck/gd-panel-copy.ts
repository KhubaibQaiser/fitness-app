/** The attributes that name or point at an element: a copy of old content must keep none of them (ids would exist twice). */
const IDENTITY = ['id', 'name', 'for', 'aria-labelledby', 'aria-describedby', 'aria-controls'];

/** What holds a secret: a password input (whatever its reveal has made of it), and a field that marks itself (`data-gd-secret`: the password and code inputs). */
const SECRET = 'input[type="password"], [data-gd-secret]';

/**
 * Makes a deep copy of old panel content safe to leave on the page for a moment (9.10): no ids, names or
 * references, and no value in any secret input, since a copy can hold a typed password in its `value` attribute.
 * A copy never needs a secret; the dots for 100 ms are not worth it.
 */
export const gdStripCopy = (root: Node): void => {
  if (!(root instanceof Element)) return;
  // `Array.from`: the mobile typecheck reads this file without the DOM's iterable types.
  for (const el of [root, ...Array.from(root.querySelectorAll('*'))]) {
    for (const name of IDENTITY) el.removeAttribute(name);
    if (el.matches(SECRET)) {
      el.removeAttribute('value');
      if (el instanceof HTMLInputElement) el.value = '';
    }
  }
};
