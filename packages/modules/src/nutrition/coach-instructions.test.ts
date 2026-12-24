import { describe, expect, it } from 'vitest';
import {
  deriveInstructionsPlainText,
  formattedInstructions,
  readInstructions,
  sanitizeInstructionsText,
} from './coach-instructions';

describe('D2 smoke test — sanitizeInstructionsText', () => {
  it('strips HTML tags and event-handler attributes', () => {
    const dirty = 'Prefer <img src=x onerror="steal()"> high-protein breakfasts';
    expect(sanitizeInstructionsText(dirty)).not.toMatch(/[<>]/);
    expect(sanitizeInstructionsText(dirty)).toContain('high-protein breakfasts');
  });

  it('strips zero-width and control characters used to hide text', () => {
    const dirty = 'Focus on lean\u200B\u0000 proteins';
    expect(sanitizeInstructionsText(dirty)).toBe('Focus on lean proteins');
  });

  it('hard-caps length so one bad input cannot balloon prompt cost', () => {
    expect(sanitizeInstructionsText('a'.repeat(5000)).length).toBeLessThanOrEqual(2000);
  });

  it('strips a malformed/unclosed tag as defense in depth', () => {
    const dirty = 'Avoid <script>alert(1) organ meats';
    expect(sanitizeInstructionsText(dirty)).not.toMatch(/[<>]/);
  });

  it('preserves newlines but collapses runs of blank lines', () => {
    const dirty = 'Line one\n\n\n\n\nLine two';
    expect(sanitizeInstructionsText(dirty)).toBe('Line one\n\nLine two');
  });

  it('preserves legitimate content with no HTML/control characters unchanged', () => {
    const clean = '**Prefer** high-protein breakfasts.\n- Keep prep under 10 minutes.';
    expect(sanitizeInstructionsText(clean)).toBe(clean);
  });
});

describe('D2 smoke test — deriveInstructionsPlainText', () => {
  it('strips the markdown-subset syntax coaches type, leaving plain readable text', () => {
    const rich =
      '# Breakfast style\n**Prefer** high-protein options.\n- Keep prep under 10 min\n_no dairy_';
    expect(deriveInstructionsPlainText(rich)).toBe(
      'Breakfast style\nPrefer high-protein options.\nKeep prep under 10 min\nno dairy',
    );
  });

  it('drops empty lines rather than preserving them as blank plain-text lines', () => {
    expect(deriveInstructionsPlainText('First\n\nSecond')).toBe('First\nSecond');
  });
});

describe('readInstructions', () => {
  it('keeps the formatting for the coach and gives the model the words', () => {
    const html =
      '<h3>Tone</h3><p>Use <b>desi names</b> &amp; <i>warm</i> words.</p><ul><li>Short</li><li>Kind</li></ul>';
    expect(readInstructions(html)).toEqual({
      ok: true,
      value: { richText: html, plainText: 'Tone\nUse desi names & warm words.\nShort\nKind' },
    });
  });

  it.each([
    ['a script', '<p>a<script>steal()</script>b</p>', '<p>ab</p>', 'ab'],
    ['attributes', '<p title="x" onclick="y()">a</p>', '<p>a</p>', 'a'],
    ['a link, keeping its words', '<p><a href="javascript:x">menu</a></p>', '<p>menu</p>', 'menu'],
    ['zero-width characters', '<p>le\u200Ban</p>', '<p>lean</p>', 'lean'],
    ['invisible tag characters', '<p>lean\u{E0069}\u{E0067}</p>', '<p>lean</p>', 'lean'],
    ['a direction override', '<p>\u202Elean\u00AD</p>', '<p>lean</p>', 'lean'],
  ])('drops %s', (_, input, richText, plainText) => {
    expect(readInstructions(input)).toEqual({ ok: true, value: { richText, plainText } });
  });

  it.each([
    ['a nested list', '<ul><li>onions<ul><li>mint</li></ul></li></ul>', 'onions\nmint'],
    ['a block after loose text', '<b>onions</b><p>mint</p>', 'onions\nmint'],
  ])('keeps the words of %s apart', (_, input, plainText) => {
    expect(readInstructions(input)).toMatchObject({ ok: true, value: { plainText } });
  });

  it('never gives the model a tag that was typed as text', () => {
    const read = readInstructions('<p>&lt;script&gt;alert(1)&lt;/script&gt; lean</p>');
    expect(read).toMatchObject({
      ok: true,
      value: { plainText: 'script alert(1) /script lean' },
    });
  });

  it.each([
    ['<p>Prep &lt; 10 min, protein &gt; carbs</p>', 'Prep under 10 min, protein carbs'],
    ['<p>Onions = none</p>', 'Onions = none'],
  ])('keeps every word of %s', (richText, plainText) => {
    expect(readInstructions(richText)).toEqual({ ok: true, value: { richText, plainText } });
  });

  it.each([
    ['a script inside a list', '<ul><li>a<script>steal()</script></li></ul><p>b</p>'],
    ['a script that is never closed', '<p>a b</p><script>steal()'],
    ['a tag that is never closed', '<p>a b</p><img src="x" onerror="steal()"'],
    ['a quote that is never closed', '<p>a b</p><p title="steal()>c</p>'],
    ['attributes on kept tags', '<p onclick="steal()"><b style="steal()">a</b> b</p>'],
    ['an attribute that holds a tag', '<p title="<script>steal()</script>">a b</p>'],
    ['a slash for a space', '<p/onclick=steal()>a b</p>'],
    ['mixed case and line breaks', '<P>a<ScRiPt\n>steal()</sCrIpT\n> b</P>'],
    ['a comment', '<p>a<!-- <script>steal()</script> --> b</p>'],
    ['a drawing', '<p>a<svg onload="steal()"><path d="steal()"/></svg> b</p>'],
    ['tags closed in the wrong order', '<p><b>a<i onclick="steal()"> b</b></i></p>'],
  ])('lets no tag or attribute through from %s', (_, input) => {
    const read = readInstructions(input);
    if (!read.ok) throw new Error(read.error.code);
    const { richText, plainText } = read.value;
    expect(richText.replace(/<\/?(?:p|br|b|i|ul|li)>/g, '')).not.toMatch(/[<>]/);
    expect(plainText).toMatch(/a[^]*b/);
    expect(plainText).not.toMatch(/[<>]/);
    expect(richText + plainText).not.toMatch(/steal|onclick|onerror|onload|style|title/i);
  });

  it('leaves only words of a tag split around another tag', () => {
    expect(readInstructions('<p>a<scr<script>x()</script>ipt>b</p>')).toEqual({
      ok: true,
      value: { richText: '<p>ax()ipt&gt;b</p>', plainText: 'ax()ipt b' },
    });
  });

  it.each([
    ['Fat <60 g, protein >150 g', 'Fat under 60 g, protein over 150 g'],
    ['Fat < 60 g', 'Fat under 60 g'],
    ['Fat <60g', 'Fat under 60g'],
    ['carbs<200', 'carbs under 200'],
    [
      'Oil <1/2 tbsp, salt <.5 tsp, ghee <½ tsp',
      'Oil under 1/2 tbsp, salt under .5 tsp, ghee under ½ tsp',
    ],
    ['Fat <=60 g, protein >= 150 g', 'Fat at most 60 g, protein at least 150 g'],
    ['Fat =<60 g', 'Fat at most 60 g'],
    ['Fat -<60 g', 'Fat - under 60 g'],
    ['desi names <3', 'desi names under 3'],
    ['<60 g>', 'under 60 g'],
    ['Fat ≤60 g, protein ≥ 150 g', 'Fat ≤60 g, protein ≥ 150 g'],
    ['Swap maida > atta', 'Swap maida atta'],
    ['protein > carbs, fat < protein', 'protein carbs, fat protein'],
    ['protein >= carbs', 'protein carbs'],
    ['60 < fat < 90', '60 fat under 90'],
    ['90 > fat > 60', '90 fat over 60'],
    ['60 <= fat <= 90', '60 fat at most 90'],
    ['> 150 g protein', 'over 150 g protein'],
    ['Budget < Rs 500', 'Budget Rs 500'],
    ['Fat 60 <', 'Fat 60'],
    ['Fat 60 <=', 'Fat 60'],
    ['protein =< carbs', 'protein carbs'],
    ['Swap 2 roti > 1 naan', 'Swap 2 roti over 1 naan'],
    ['protein >carbs, fat< protein, a<b', 'protein carbs, fat protein, a b'],
    ['rice -> roti, naan --> roti, tea => milk', 'rice - roti, naan -- roti, tea = milk'],
    [
      'rice -> 2 roti, rice => 2 roti, 2 roti <- rice',
      'rice - 2 roti, rice = 2 roti, 2 roti - rice',
    ],
    ['> Warm words', 'Warm words'],
    ['a << 60, b >> 60, c <> 60', 'a 60, b 60, c 60'],
    ['</p> <|im_end|> <b>x', '/p |im_end| b x'],
  ])('gives the model %j as %j', (typed, plainText) => {
    const richText = `<p>${typed.replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</p>`;
    expect(readInstructions(richText)).toEqual({ ok: true, value: { richText, plainText } });
  });

  it('counts the words the model reads towards the limit', () => {
    const signs = (n: number) => `<p>${'&lt;1'.repeat(n)}</p>`;
    expect(readInstructions(signs(1000))).toEqual({
      ok: false,
      error: { code: 'INSTRUCTIONS_TOO_LONG' },
    });
    const fits = readInstructions(signs(250));
    expect(fits.ok && fits.value.plainText.length).toBe(1999);
    expect(readInstructions(signs(251)).ok).toBe(false);
  });

  it('reads a sign beside a no-break space and stops at the end of a line', () => {
    expect(
      readInstructions('<p>Fat &lt;&nbsp;60 g</p><p>protein &gt;</p><p>150 g</p>'),
    ).toMatchObject({ ok: true, value: { plainText: 'Fat under 60 g\nprotein\n150 g' } });
  });

  it.each(['Call 0300 &lt;1234567', 'Call 0300 &gt; 1234567', 'Call &lt;03001234567'])(
    'refuses contact details written with signs: %s',
    (text) => {
      expect(readInstructions(`<p>${text}</p>`)).toEqual({
        ok: false,
        error: { code: 'INSTRUCTIONS_CONTACT_DETAILS' },
      });
    },
  );

  it('keeps the text on the page when only signs were typed', () => {
    const richText = '<p>&lt;&gt;</p>';
    expect(readInstructions(richText)).toEqual({ ok: true, value: { richText, plainText: '' } });
  });

  it.each([
    ['a zero-width character', '<p>le&#8203;an</p>'],
    ['a named reference it cannot read', '<p>le&ZeroWidthSpace;an</p>'],
    ['a control character', '<p>le&#1;an</p>'],
  ])('refuses %s written as a reference', (_, input) => {
    expect(readInstructions(input)).toEqual({ ok: false, error: { code: 'INSTRUCTIONS_REFUSED' } });
  });

  it('counts the words, not the tags, against the limit', () => {
    const full = `<h3>${'a'.repeat(1000)}</h3><p><b>${'b'.repeat(999)}</b></p>`;
    expect(readInstructions(full)).toMatchObject({ ok: true, value: { richText: full } });
    expect(readInstructions(full.replace('</b>', 'b</b>'))).toEqual({
      ok: false,
      error: { code: 'INSTRUCTIONS_TOO_LONG' },
    });
  });

  it('refuses plain text over the limit instead of cutting it', () => {
    expect(readInstructions('a'.repeat(2000))).toMatchObject({ ok: true });
    expect(readInstructions('a'.repeat(2001))).toEqual({
      ok: false,
      error: { code: 'INSTRUCTIONS_TOO_LONG' },
    });
  });

  it.each([
    ['a phone number', '<p>Call <b>0300</b> 1234567</p>'],
    ['an email address', '<p>Mail ali&#64;example.com</p>'],
    ['a link', 'See www.example.com'],
  ])('refuses %s', (_, input) => {
    expect(readInstructions(input)).toEqual({
      ok: false,
      error: { code: 'INSTRUCTIONS_CONTACT_DETAILS' },
    });
  });

  it('keeps gram amounts, dates and calorie ranges', () => {
    const html =
      '<p>Rice 100-150-200 g, 1200 - 1500 kcal</p><p>Ramadan 2026-02-18 to 2026-03-19</p>';
    expect(readInstructions(html)).toMatchObject({ ok: true, value: { richText: html } });
  });

  it('stores plain text as one paragraph a line', () => {
    expect(readInstructions('**Warm** tone\n\n- salt & pepper')).toEqual({
      ok: true,
      value: {
        richText: '<p>Warm tone</p><p>salt &amp; pepper</p>',
        plainText: 'Warm tone\nsalt & pepper',
      },
    });
  });

  it.each(['', '   ', '<p></p>', '<p><br></p>', '<p>&nbsp;</p>'])(
    'reads %j as cleared',
    (input) => {
      expect(readInstructions(input)).toEqual({ ok: true, value: { richText: '', plainText: '' } });
    },
  );

  it('reads its own output back unchanged', () => {
    const first = readInstructions('<h3>Tone</h3><p>a &lt; b &amp;amp; c</p><ul><li>x</li></ul>');
    if (!first.ok) throw new Error(first.error.code);
    expect(readInstructions(first.value.richText)).toEqual(first);
  });
});

describe('formattedInstructions', () => {
  it('opens an older text as its words, one paragraph a line', () => {
    const row = { richText: '# Tone\n**Warm** & kind', plainText: 'Tone\nWarm & kind' };
    expect(formattedInstructions(row)).toBe('<p>Tone</p><p>Warm &amp; kind</p>');
  });

  it('opens a formatted text as saved', () => {
    const row = { richText: '<h3>Tone</h3>', plainText: 'Tone' };
    expect(formattedInstructions(row)).toBe('<h3>Tone</h3>');
  });
});
