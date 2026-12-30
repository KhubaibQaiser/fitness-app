import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, expectTypeOf, it, vi } from 'vitest';
import { useRefreshTint as useWebTint } from './use-refresh-tint';
import { useRefreshTint as useNativeTint } from './use-refresh-tint.native';

const useTheme = vi.hoisted(() => vi.fn<() => { actionText?: { val: unknown } }>());
vi.mock('@gymos/ui', () => ({ useTheme }));

beforeEach(() => useTheme.mockReset());

const Tint = ({ useTint }: { useTint: typeof useWebTint }) => {
  const tint = useTint();
  return <output>{tint}</output>;
};

it('does not resolve a theme for web because it has no system refresh control', () => {
  expect(renderToStaticMarkup(<Tint useTint={useWebTint} />)).toBe('<output></output>');
  expect(useTheme).not.toHaveBeenCalled();
});

it('uses the native action text color for the refresh control', () => {
  useTheme.mockReturnValue({ actionText: { val: '#1265ab' } });
  expect(renderToStaticMarkup(<Tint useTint={useNativeTint} />)).toBe('<output>#1265ab</output>');
  expectTypeOf<typeof useNativeTint>().toExtend<typeof useWebTint>();
});

it.each([
  { label: 'a non-string color', theme: { actionText: { val: 42 } } },
  { label: 'no action text token', theme: {} },
])('reports a broken native theme with $label', ({ theme }) => {
  useTheme.mockReturnValue(theme);
  expect(() => renderToStaticMarkup(<Tint useTint={useNativeTint} />)).toThrow(
    'AppScreen: the theme has no actionText',
  );
});
