import { expect, it } from 'vitest';
import { previewHtml } from './today-note-html';

it.each([
  ['drops a link', '<p>The <a href="https://a.co/x">guide</a>, now</p>', '<p>The guide, now</p>'],
  [
    'keeps other tags and entities',
    '<p><b>a</b> &lt;a&gt; <A HREF="mailto:x@y.z">b</A></p>',
    '<p><b>a</b> &lt;a&gt; b</p>',
  ],
  ['leaves plain words alone', 'a < b and <abbr>', 'a < b and <abbr>'],
  ['starts at the first words', '<p></p><p><br></p><br><p>Hello</p>', '<p>Hello</p>'],
  ['starts a plain note at its first words', '\n\nHello', 'Hello'],
  [
    'stays formatted when a link was its only tag',
    'Tom &amp; Jo: <a href="https://a.co">guide</a>',
    '<p>Tom &amp; Jo: guide</p>',
  ],
])('%s', (_, body, preview) => {
  expect(previewHtml(body)).toBe(preview);
});
