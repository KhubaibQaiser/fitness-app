import { describe, expect, it } from 'vitest';
import { signatureHtml } from './signature-surface-html';

// Dark theme values: the field background and fg.primary (tokens.floodlight.json).
const DARK = { paper: '#0C0F19', ink: '#F3F6FA' };

describe('phone signature surface page (F5b)', () => {
  it('draws on the theme’s field background with the theme’s ink, not a white box', () => {
    const html = signatureHtml(DARK);
    expect(html).toContain('background: #0C0F19;');
    expect(html).toContain("ctx.fillStyle = '#0C0F19'");
    expect(html).toContain("draw(ctx, '#F3F6FA')");
    expect(html).not.toContain('background: #fff;');
  });

  it('still reports dark ink on white, so the stored signature reads in any theme', () => {
    const html = signatureHtml(DARK);
    expect(html).toContain("octx.fillStyle = '#ffffff'");
    expect(html).toContain("draw(octx, '#111111')");
  });

  it('refuses anything but a colour, since it is written into the page', () => {
    expect(() => signatureHtml({ paper: "red'; alert(1); '", ink: '#111' })).toThrow(
      'is not a colour',
    );
    expect(signatureHtml({ paper: 'rgba(12, 15, 25, 1)', ink: '#fff' })).toContain(
      'background: rgba(12, 15, 25, 1);',
    );
  });
});
