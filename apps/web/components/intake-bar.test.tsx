import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { IntakeModel } from '../../../packages/app/src/features/intake-deck/use-intake-screen';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { IntakeBar } = await import('../../../packages/app/src/features/intake-deck/intake-bar');
const { intakeWebCss } =
  await import('../../../packages/app/src/features/intake-deck/intake-web-css');

const bar = (desktop: boolean) =>
  renderToString(
    <TamaguiProvider config={config} defaultTheme="light">
      <IntakeBar
        m={
          {
            desktop,
            step: 1,
            back: false,
            isCreating: false,
            creation: { phase: 'idle', failure: null },
            goRef: { current: null },
            goBack: () => undefined,
            next: () => undefined,
          } as unknown as IntakeModel
        }
      />
    </TamaguiProvider>,
  );

describe('the action bar of New client (O606)', () => {
  it('is drawn the same before and after the page knows it is on a desktop', () => {
    expect(bar(false)).toContain('Continue');
    expect(bar(true)).toBe(bar(false));
  });

  it('takes its height from the style sheet: 48 on the phone, 56 from 1024', () => {
    const css = intakeWebCss();
    const desktop = css.indexOf('@media (min-width:1024px){');
    const phone = css.indexOf('.bar .a-qb{height:48px;}');
    expect(phone).toBeGreaterThan(-1);
    expect(phone).toBeLessThan(desktop);
    expect(css.indexOf('.bar .a-qb{height:56px;}')).toBeGreaterThan(desktop);
  });
});
