import { act, render } from '@testing-library/react-native';
import AccountPage from '../../app/(coach)/(account)/settings/index';

/**
 * Native A3 (Account 7.1): the Account tab stays mounted, so the route counts each focus as a visit and hands it
 * to the screen, which plays the entrance once per visit (as arriving from another dock item does on web).
 */

const mockVisits: number[] = [];
let mockFocus: (() => void) | undefined;
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => {
    mockFocus = effect;
  },
}));
jest.mock('@gymos/app/features/account/account-screen.native', () => ({
  AccountScreen: ({ visit }: { visit: number }) => {
    mockVisits.push(visit);
    return null;
  },
}));

describe('Account route visits (A3)', () => {
  it('counts each focus as a new visit', async () => {
    await render(<AccountPage />);
    expect(mockVisits.at(-1)).toBe(0);
    await act(() => mockFocus?.());
    expect(mockVisits.at(-1)).toBe(1);
    await act(() => mockFocus?.());
    expect(mockVisits.at(-1)).toBe(2);
  });
});
