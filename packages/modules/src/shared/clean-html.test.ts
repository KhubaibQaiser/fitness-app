import { describe, expect, it } from 'vitest';
import { cleanNoteHtml, NOTE_BODY_MAX } from './clean-html';

describe('cleanNoteHtml', () => {
  it.each([
    ['bold and italic', '<p>Good <b>week</b>, <i>steady</i> sleep.</p>'],
    ['strong and em', '<p><strong>Strong</strong> <em>steady</em></p>'],
    ['both lists', '<ul><li>more water</li><li>less sugar</li></ul><ol><li>walk</li></ol>'],
    ['an https link', '<p>See <a href="https://example.com/guide?a=1&amp;b=2">the guide</a>.</p>'],
    ['an http link', '<p><a href="http://example.com">old site</a></p>'],
    ['a mailto link', '<p><a href="mailto:coach@example.com">write</a></p>'],
    ['a line break', '<p>one</p><br><p>two</p>'],
    ['entities in text', '<p>Weight &lt; 80 kg &amp; mood &lt;3 &nbsp;</p>'],
    ['formatting inside a list', '<ul><li><b>Walk</b> <a href="https://x.io/a">here</a></li></ul>'],
  ])('keeps %s exactly', (_, body) => {
    expect(cleanNoteHtml(body)).toBe(body);
  });

  it.each([
    ['the editor wrapper', '<html><p>x</p></html>', '<p>x</p>'],
    ['upper-case tags', '<P><B>x</B></P>', '<p><b>x</b></p>'],
    ['every attribute but href', '<p class="x" style="color:red" onclick="a()">x</p>', '<p>x</p>'],
    ['on* on a kept tag', '<b onmouseover=alert(1)>x</b>', '<b>x</b>'],
    [
      'extra attributes on a link',
      '<a href="https://x.io" target="_top" onclick="x()">x</a>',
      '<a href="https://x.io">x</a>',
    ],
    ['a script and its code', '<script>alert(1)</script><p>x</p>', '<p>x</p>'],
    ['a script in mixed case', '<ScRiPt>alert(1)</sCrIpT><p>x</p>', '<p>x</p>'],
    ['a style block', '<style>p{color:red}</style><p>x</p>', '<p>x</p>'],
    ['an image with onerror', '<img src=x onerror=alert(1)><p>hi</p>', '<p>hi</p>'],
    ['an iframe', '<iframe src="https://evil.example"></iframe><p>hi</p>', '<p>hi</p>'],
    ['an svg with onload', '<svg onload=alert(1)><p>hi</p></svg>', '<p>hi</p>'],
    ['other tags, keeping their text', '<u>under</u> <h1>head</h1>', '<p>under head</p>'],
    ['a link without an address', '<a>bare</a> <b>x</b>', 'bare <b>x</b>'],
    ['a comment', '<p>a<!-- <script>alert(1)</script> -->b</p>', '<p>ab</p>'],
    ['a declaration', '<!DOCTYPE html><p>x</p>', '<p>x</p>'],
    ['unclosed tags', '<p><b>bold <i>both</p>', '<p><b>bold <i>both</i></b></p>'],
    ['tags never closed', '<ul><li>a', '<ul><li>a</li></ul>'],
    ['stray closing tags', '</b></p>x', '<p>x</p>'],
    ['a tag cut off at the end', '<p>hi</p><img src=x onerror=alert(1)', '<p>hi</p>'],
    [
      'a link inside a link',
      '<a href="https://a.io">x<a href="https://b.io">y</a></a>',
      '<a href="https://a.io">xy</a>',
    ],
    ['a quoted > inside an attribute', '<b title="a>b">x</b>', '<b>x</b>'],
    ['self-closing forms', '<p>a<br/>b</p>', '<p>a<br>b</p>'],
    [
      'plain text, escaped and wrapped',
      'Tom & Jerry: a < b > c',
      '<p>Tom &amp; Jerry: a &lt; b &gt; c</p>',
    ],
  ])('cleans %s', (_, body, out) => {
    expect(cleanNoteHtml(body)).toBe(out);
    // Cleaning is stable, and nothing but the allow-list's bare tags and `a href` can come out.
    expect(cleanNoteHtml(out)).toBe(out);
    for (const tag of out.match(/<[^>]*>?/g) ?? [])
      expect(tag).toMatch(/^<\/?(p|br|b|strong|i|em|ul|ol|li|a)>$|^<a href="https?:[^"<>\s]*">$/);
  });

  it.each([
    ['a javascript link', '<a href="javascript:alert(1)">x</a>'],
    ['a mixed-case javascript link', '<a href="JaVaScRiPt:alert(1)">x</a>'],
    ['an unquoted javascript link', '<a href=javascript:alert(1)>x</a>'],
    ['a single-quoted javascript link', "<a href='javascript:alert(1)'>x</a>"],
    ['a leading space', '<a href=" javascript:alert(1)">x</a>'],
    ['a hex entity-split scheme', '<a href="java&#x09;script:alert(1)">x</a>'],
    ['a decimal entity-split scheme', '<a href="java&#9;script:alert(1)">x</a>'],
    ['an entity-encoded scheme', '<a href="&#106;avascript:alert(1)">x</a>'],
    ['an entity without a semicolon', '<a href="&#106avascript:alert(1)">x</a>'],
    ['a named entity', '<a href="javascript&colon;alert(1)">x</a>'],
    ['a tab-split scheme', '<a href="java\tscript:alert(1)">x</a>'],
    ['a newline-split scheme', '<a href="java\nscript:alert(1)">x</a>'],
    ['a data link', '<a href="data:text/html,<b>x</b>">x</a>'],
    ['a vbscript link', '<a href="vbscript:msgbox(1)">x</a>'],
    ['a relative link', '<a href="/admin">x</a>'],
    ['a scheme-relative link', '<a href="//evil.example">x</a>'],
    ['a tel link', '<a href="tel:123">x</a>'],
    ['a backslash link', '<a href="https:\\\\evil.example">x</a>'],
    ['an empty link', '<a href="">x</a>'],
    ['a NUL in a link', '<a href="https://x.io/&#0;">x</a>'],
    ['a NUL character', '<p>a\u0000b</p>'],
    ['an escape character', 'a\u001bb'],
    ['a DEL character', 'a\u007fb'],
    ['a C1 control character', 'a\u0085b'],
    ['a direction override', 'a‮b'],
    ['an empty note', ''],
    ['white space only', '  \n '],
    ['an empty paragraph', '<p></p>'],
    ['an empty editor', '<html><br></html>'],
    ['a hard space only', '<p>&nbsp;</p>'],
    ['only a script', '<script>alert(1)</script>'],
    ['one character over the limit', 'a'.repeat(NOTE_BODY_MAX + 1)],
    ['a note that grows past the limit when cleaned', '<'.repeat(NOTE_BODY_MAX - 10)],
  ])('refuses %s', (_, body) => {
    expect(cleanNoteHtml(body)).toBeNull();
  });

  it.each([
    ['a bidi override as a hex reference', '<p>a&#x202e;b</p>'],
    ['NUL as a decimal reference', '<p>a&#0;b</p>'],
    ['BEL as a hex reference', '<p>a&#x7;b</p>'],
    ['a C1 control as a reference', '<p>a&#133;b</p>'],
    ['an out-of-range reference', '<p>a&#x110000;b</p>'],
  ])('refuses %s', (_, body) => {
    expect(cleanNoteHtml(body)).toBeNull();
  });

  it('keeps a numeric reference to an ordinary character', () => {
    expect(cleanNoteHtml('<p>caf&#233; &#x1F4AA;</p>')).toBe('<p>caf&#233; &#x1F4AA;</p>');
  });

  it('keeps all the text after a raw-text element when the input has a dotted capital I', () => {
    expect(cleanNoteHtml('<p>İİİ</p><script>x</script><p>after</p>')).toBe(
      '<p>İİİ</p><p>after</p>',
    );
  });

  it.each(['<!-->', '<!--->'])('treats %s as an empty comment, not the rest of the note', (c) => {
    expect(cleanNoteHtml(`<p>a</p>${c}<p>b</p>`)).toBe('<p>a</p><p>b</p>');
  });

  it('keeps a note at the limit', () => {
    const body = `<p>${'a'.repeat(NOTE_BODY_MAX - 7)}</p>`;
    expect(cleanNoteHtml(body)).toBe(body);
  });
});
