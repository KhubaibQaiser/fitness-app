// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('react-native-ui-datepicker', () => ({
  default: () => null,
  useDefaultStyles: () => ({}),
}));

/**
 * F5c on web: each of Today's status chips draws its own glyph and words from F2's status words (#238), and
 * the queue row's name link points at its chip with `aria-describedby`.
 */
let ui: typeof UiKit;
beforeAll(async () => {
  ui = await import('@gymos/ui');
}, 30_000);

const html = (node: ReactNode) =>
  renderToString(
    <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
      {node}
    </ui.TamaguiProvider>,
  );
type Words = { tone: UiKit.StatusChipTone; icon: UiKit.StatusChipIcon; label: string };
const chipOf = (words: Words) => <ui.StatusChip {...words} />;
// F2's words for each of Today's statuses (status.test.ts pins them, and typechecks them against the chip).
const TODAY: Words[] = [
  { label: 'Red flag', icon: 'Flag', tone: 'danger' },
  { label: 'Check‑in 109 d overdue', icon: 'Clock', tone: 'warning' },
  { label: 'Check‑in due', icon: 'Calendar', tone: 'calm' },
  { label: 'Plan blocked', icon: 'AlertTriangle', tone: 'warningSolid' },
  { label: 'Draft v1', icon: 'Pencil', tone: 'draft' },
  { label: 'Intake, step 3 of 5', icon: 'Pencil', tone: 'draft' },
  { label: 'On track', icon: 'Check', tone: 'calm' },
];

describe("Today's status chips on web (F5c)", () => {
  it.each(TODAY.map((w) => [w.label, w] as const))('draws "%s" with its own glyph', (_t, words) => {
    const glyph = ui_(words.icon);
    const chip = html(chipOf(words));
    expect(chip).toContain(words.label);
    // The glyph's own drawing, as the icon set renders it alone, sits inside the chip (colours aside).
    const noStroke = (s: string) => s.replace(/ stroke="[^"]*"/g, '');
    const drawing = /<svg[^>]*>([\s\S]*)<\/svg>/.exec(html(glyph()))?.[1];
    if (!drawing) throw new Error('no glyph drawing');
    expect(noStroke(chip)).toContain(noStroke(drawing));
  });

  it('draws the status glyph, not the tone glyph, when two statuses share a tone (#238)', () => {
    const clock = html(<ui.StatusChip tone="danger" icon="Clock" label="Check‑in 3 d overdue" />);
    const toneOnly = html(<ui.StatusChip tone="danger" label="Check‑in 3 d overdue" />);
    expect(clock).toContain('12 6 12 12 16 14');
    expect(toneOnly).not.toContain('12 6 12 12 16 14');
  });
});

describe('the queue row on web (F5c)', () => {
  it("points the name link at the chip, and shows row C's lead reason, action and coach line", () => {
    document.body.innerHTML = html(
      <ui.QueueRow
        clientId="c14"
        name="Demo client 14"
        reason="Reported dizziness at the 16 Nov check‑in"
        status={{ tone: 'danger', icon: 'Flag', label: 'Red flag' }}
        coach="you"
        emphasis="lead"
        action={<a href="#review">Review check‑in</a>}
        onPress={vi.fn()}
      />,
    );
    const link = document.querySelector('[role="link"]');
    const chipId = link?.getAttribute('aria-describedby');
    expect(chipId).toBeTruthy();
    expect(document.getElementById(String(chipId))?.textContent).toBe('Red flag');
    expect(document.body.textContent).toContain('Coach: you');
    expect(document.body.textContent).toContain('Reported dizziness at the 16 Nov check‑in');
    expect(document.querySelector('a[href="#review"]')).not.toBeNull();
  });

  it('keeps a quiet narrow row to the name, chip and chevron', () => {
    document.body.innerHTML = html(
      <ui.QueueRow
        clientId="c22"
        name="Demo client 22"
        reason="Last check-in 23 Aug"
        status={{ tone: 'warning', icon: 'Clock', label: 'Check‑in 12 d overdue' }}
        action={<a href="#log">Log check‑in</a>}
        onPress={vi.fn()}
      />,
    );
    expect(document.body.textContent).toContain('Check‑in 12 d overdue');
    expect(document.body.textContent).not.toContain('Last check-in 23 Aug');
    expect(document.querySelector('a[href="#log"]')).toBeNull();
  });
});

function ui_(name: UiKit.StatusChipIcon) {
  return () => {
    const Glyph = ui[name];
    return <Glyph size={14} color="fgSecondary" />;
  };
}
