// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useRouteTestModel } from './use-route-test-model';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('@gymos/ui', () => ({
  trapTab: () => null,
  TABLET_RANGE_MIN_PX: 744,
  DESKTOP_RANGE_MIN_PX: 1200,
}));
vi.mock('@gymos/platform', () => ({
  useDebouncedValue: (value: string) => value,
  storage: { getItem: () => null },
}));
vi.mock('solito/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
}));
vi.mock('../../../packages/app/src/api', () => ({
  useMe: () => ({ data: { userId: 'coach-1' } }),
  useRoster: () => ({ data: undefined, isError: false, isPending: false }),
}));

const { useCommandPalette } =
  await import('../../../packages/app/src/features/shell/use-command-palette');
const { useNewIntakeAsked } =
  await import('../../../packages/app/src/features/intake-deck/intake-new-asked');

it('asks for an empty intake from "New client" in the palette (O522)', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  type PaletteModel = { palette: ReturnType<typeof useCommandPalette>; asked: number };
  let seen: PaletteModel | undefined;
  const capture = (model: PaletteModel) => {
    seen = model;
  };
  const Palette = () => {
    const palette = useCommandPalette(true, () => undefined);
    const asked = useNewIntakeAsked();
    useRouteTestModel({ palette, asked }, capture);
    return null;
  };
  const root = createRoot(document.createElement('div'));
  act(() => root.render(<Palette />));
  const option = seen?.palette.options.find((o) => o.label === 'New client');
  if (option === undefined) throw new Error('The palette has no New client');
  act(() => seen?.palette.choose(option));
  expect(seen?.asked).toBe(1);
  expect(push).toHaveBeenCalledWith('/clients/new', expect.anything());
  act(() => root.unmount());
});
