import { describe, expect, it } from 'vitest';
import { isSafeNoteBody, NOTE_BODY_MAX } from './note-body';

describe('isSafeNoteBody', () => {
  it.each([
    ['plain text', 'Ate well this week.'],
    ['bold and italic', '**Strong** week, *steady* sleep.'],
    ['a bulleted list', '- more water\n- less sugar'],
    ['a numbered list', '1. walk\n2. lift'],
    ['an https link', 'See [the guide](https://example.com/guide?a=1&b=2).'],
    ['an http link', '[old site](http://example.com)'],
    ['a mailto link', '[write](mailto:coach@example.com)'],
    ['a link with parentheses', '[wiki](https://en.wikipedia.org/wiki/Oat_(grain))'],
    ['a less-than sign that is not a tag', 'Weight < 80 kg, mood <3'],
    ['escaped marks', 'Score 5 \\* 2'],
    ['a tab', 'Sets:\t3'],
    ['exactly the limit', 'a'.repeat(NOTE_BODY_MAX)],
  ])('accepts %s', (_, body) => {
    expect(isSafeNoteBody(body)).toBe(true);
  });

  it.each([
    ['a script tag', '<script>alert(1)</script>'],
    ['an image with onerror', '<img src=x onerror=alert(1)>'],
    ['a closing tag', 'hi </p>'],
    ['an HTML comment', 'a <!-- x --> b'],
    ['an autolink', '<javascript:alert(1)>'],
    ['a javascript link', '[x](javascript:alert(1))'],
    ['an upper-case javascript link', '[x](JAVASCRIPT:alert(1))'],
    ['an entity-split javascript link', '[x](java&#x09;script:alert(1))'],
    ['a named entity in a link', '[x](javascript&colon;alert(1))'],
    ['a data link', '[x](data:text/html,<b>x</b>)'],
    ['a data link without html', '[x](data:text/plain,hi)'],
    ['a vbscript link', '[x](vbscript:msgbox(1))'],
    ['a relative link', '[x](/admin)'],
    ['a scheme-relative link', '[x](//evil.example)'],
    ['a tel link', '[x](tel:123)'],
    ['a link with a title', '[x](https://example.com "t")'],
    ['an angle-bracket link', '[x](<https://example.com>)'],
    ['a link with a backslash', '[x](https:\\\\evil.example)'],
    ['an unclosed link', '[x](https://example.com'],
    ['an empty link', '[x]()'],
    ['an image', '![x](https://example.com/a.png)'],
    ['a reference definition', '[x]: javascript:alert(1)'],
    ['a NUL character', 'a\u0000b'],
    ['an escape character', 'a\u001bb'],
    ['a DEL character', 'a\u007fb'],
    ['a C1 control character', 'a\u0085b'],
    ['a direction override', 'a‮b'],
    ['one character over the limit', 'a'.repeat(NOTE_BODY_MAX + 1)],
    ['an empty note', ''],
  ])('refuses %s', (_, body) => {
    expect(isSafeNoteBody(body)).toBe(false);
  });
});
