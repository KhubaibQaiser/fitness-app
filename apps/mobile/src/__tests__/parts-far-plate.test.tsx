import { render, screen } from '@testing-library/react-native';
import { GdFarPlate, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

// The far plate's edge is its one view with a 1 px border.
const edges = () => JSON.stringify(screen.toJSON()).split('"borderWidth":1').length - 1;
const draw = (edge?: boolean) =>
  render(
    <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
      <GdFarPlate look="glass" radius={22} {...(edge === undefined ? {} : { edge })} />
    </TamaguiProvider>,
  );

describe('the far plate on native: its 1 px edge (shared 9.16, 9.41)', () => {
  it('draws the edge by default, as every current caller had it', async () => {
    await draw();
    expect(edges()).toBe(1);
  });

  it('draws it when asked for, the same as the default', async () => {
    await draw(true);
    expect(edges()).toBe(1);
  });

  it('draws no edge with edge={false} (9.41: no edge or shadow)', async () => {
    await draw(false);
    expect(edges()).toBe(0);
  });
});
