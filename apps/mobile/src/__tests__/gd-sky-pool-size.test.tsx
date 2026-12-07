import { render } from '@testing-library/react-native';
import { GlassDeckSky, tamaguiConfig, TamaguiProvider } from '@gymos/ui';

/**
 * PR 8 pass 9 (ruling O234): iOS filled each pool's 120vmax gradient as a bitmap about 3,000 px square. The
 * pool is now drawn 128 pt square and scaled up by its transform.
 */

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockSvgs: Record<string, unknown>[] = [];
jest.mock('react-native-svg', () => {
  const actual = jest.requireActual<Record<string, unknown>>('react-native-svg');
  return {
    __esModule: true,
    ...actual,
    default: (props: Record<string, unknown>) => {
      mockSvgs.push(props);
      return null;
    },
  };
});

describe('GlassDeckSky pools', () => {
  beforeEach(() => {
    mockSvgs.length = 0;
  });

  it('draws both pools 128 pt square', async () => {
    await render(
      <TamaguiProvider config={tamaguiConfig} defaultTheme="dark">
        <GlassDeckSky />
      </TamaguiProvider>,
    );
    const pools = mockSvgs.filter((p) => p.width === 128);
    expect(pools).toHaveLength(2);
    for (const p of pools) expect(p.height).toBe(128);
  });
});
