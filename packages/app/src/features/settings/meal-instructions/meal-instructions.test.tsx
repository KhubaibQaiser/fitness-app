import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToString } from 'react-dom/server';
import { TamaguiProvider } from 'tamagui';
import { describe, expect, it, vi } from 'vitest';
import { api } from '@gymos/contracts';
import { config } from '@gymos/ui/tamagui-config';
import { MealInstructionsScreen } from './meal-instructions';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('solito/navigation', () => ({ useRouter: () => ({ back: () => undefined }) }));
// The route's chrome reads the URL; this test is about what the screen draws inside it.
vi.mock('../../shell/app-screen', () => ({
  AppScreen: ({ children, footer }: { children: React.ReactNode; footer?: React.ReactNode }) => (
    <>
      {children}
      {footer}
    </>
  ),
}));

/** ADR-0028 probe P4: `next build` and the server render draw the skeleton and never run the query. */
describe('meal instructions server render (web)', () => {
  it('draws the loading skeleton and reads nothing', () => {
    const get = vi.spyOn(api.me.mealInstructions, 'get');
    const html = renderToString(
      <TamaguiProvider config={config} defaultTheme="light">
        <QueryClientProvider client={new QueryClient()}>
          <MealInstructionsScreen />
        </QueryClientProvider>
      </TamaguiProvider>,
    );
    expect(html).toContain('Loading meal instructions');
    expect(get).not.toHaveBeenCalled();
    // The heading is outside the loading status; everything inside the status is hidden from assistive tech.
    expect(html.indexOf('Meal AI Planner')).toBeLessThan(html.indexOf('role="status"'));
    expect(html).toMatch(/role="status"[^>]*><div aria-hidden="true"/);
  });
});
