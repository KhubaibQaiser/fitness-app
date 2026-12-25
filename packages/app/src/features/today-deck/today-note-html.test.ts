import { expect, it } from 'vitest';
import { withoutLinks } from './today-note-html';

it.each([
  ['<p>The <a href="https://a.co/x">guide</a>, now</p>', '<p>The guide, now</p>'],
  ['<p><b>a</b> &lt;a&gt; <A HREF="mailto:x@y.z">b</A></p>', '<p><b>a</b> &lt;a&gt; b</p>'],
  ['a < b and <abbr>', 'a < b and <abbr>'],
])('keeps the words of a link and drops the link: %s', (body, plain) => {
  expect(withoutLinks(body)).toBe(plain);
});
