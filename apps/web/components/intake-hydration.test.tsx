// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, type ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const screenOf = vi.hoisted(() => ({ width: 0 }));

vi.mock('react-native', async () => ({
  ...(await vi.importActual<object>('react-native-web')),
  useWindowDimensions: () => ({ width: screenOf.width, height: 900 }),
}));
vi.mock('tamagui', () => ({
  Text: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
  View: ({ children }: { children?: ReactNode }) => <section>{children}</section>,
}));
vi.mock('@gymos/ui', () => ({
  GD_GLASS_STYLE_HREF: 'glass',
  GlassDeckSky: () => null,
  glassDeckWebCss: () => '',
  glassWebCss: () => '',
  useReducedMotion: () => true,
  GD_SHELL: { pad: { end: 16 } },
}));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push: () => undefined, replace: () => undefined, back: () => undefined }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('../../../packages/app/src/glass-deck/use-gd-sidebar-compact', () => ({
  useGdContentStart: () => 248,
}));
vi.mock('../../../packages/app/src/glass-deck/gd-empty-note', () => ({ GdEmptyNote: () => null }));
vi.mock('../../../packages/app/src/glass-deck/gd-form-panel', () => ({ GdFormPanel: () => null }));
vi.mock('../../../packages/app/src/glass-deck/gd-screen-scroll', () => ({
  GdScreenScroll: ({ children }: { children: ReactNode }) => <section>{children}</section>,
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-step-client', () => ({
  IntakeStepClient: () => null,
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-step-body', () => ({
  IntakeStepBody: () => null,
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-step-goal', () => ({
  IntakeStepGoal: () => null,
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-step-diet', () => ({
  IntakeStepDiet: () => null,
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-step-review', () => ({
  IntakeStepReview: () => null,
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-web-css', () => ({
  INTAKE_STYLE_HREF: 'intake',
  intakeWebCss: () => '',
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-bar', () => ({
  IntakeBar: () => null,
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-close-dialog', () => ({
  IntakeCloseDialog: () => null,
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-head', () => ({
  IntakeHead: () => null,
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-step-control', () => ({
  IntakeStepControl: () => <nav>All steps</nav>,
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-working-pane', () => ({
  IntakeWorkingPane: () => null,
}));
vi.mock('../../../packages/app/src/features/intake-deck/intake-food-sheet', () => ({
  IntakeFoodSheet: () => null,
}));

const { IntakeScreen } =
  await import('../../../packages/app/src/features/intake-deck/intake-screen');

describe('the New client page as the server draws it', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it.each([
    ['a desktop', 1440],
    ['a phone', 390],
  ])('is what the browser draws first on %s, and stays so', async (_, width) => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const page = (
      <QueryClientProvider client={new QueryClient()}>
        <IntakeScreen />
      </QueryClientProvider>
    );
    screenOf.width = 0;
    const host = document.createElement('div');
    host.innerHTML = renderToString(page);
    document.body.append(host);
    const drawn = host.textContent;
    expect(drawn).toContain('Step 1 of 5 · Client');
    expect(drawn).toContain('All steps');
    screenOf.width = width;
    const mismatches: unknown[] = [];
    const root = await act(async () => {
      const made = hydrateRoot(host, page, { onRecoverableError: (e) => mismatches.push(e) });
      await Promise.resolve();
      return made;
    });
    expect(mismatches).toEqual([]);
    expect(host.textContent).toBe(drawn);
    act(() => root.unmount());
  });
});
