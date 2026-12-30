import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('react-native-ui-datepicker', () => ({
  default: () => null,
  useDefaultStyles: () => ({}),
}));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { GdSearchClear } =
  await import('../../../packages/app/src/glass-deck/gd-search-well/components/gd-search-clear/gd-search-clear');

it.each([
  { reduced: false, scale: 0.6 },
  { reduced: true, scale: 1 },
])(
  'renders the hidden clear button at scale $scale when reduced motion is $reduced',
  ({ reduced, scale }) => {
    const html = renderToStaticMarkup(
      <TamaguiProvider config={config} defaultTheme="light">
        <GdSearchClear
          shown={false}
          reduced={reduced}
          onPress={() => undefined}
          ink="black"
          fill="white"
          edge="silver"
        />
      </TamaguiProvider>,
    );
    const clearButton = /<div class="[^"]*\bgd-search-clear\b[^"]*"[^>]*>/.exec(html)?.[0];
    expect(clearButton).toContain(`--t-scale-x:${scale};--t-scale-y:${scale};`);
    expect(clearButton).toContain('opacity:0;');
  },
);
