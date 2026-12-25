import { router } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';
import {
  CLIENTS_ADDRESS,
  type ClientsAddress,
} from '../../../../packages/app/src/features/clients/clients-address';
import {
  useAddressParams,
  type AddressParams,
} from '../../../../packages/app/src/lib/use-address-params.native';

jest.mock('react-native-gesture-handler', () => ({}));
jest.mock('@react-navigation/core', () =>
  jest.requireActual<object>('expo-router/react-navigation'),
);
jest.mock('@react-navigation/native', () =>
  jest.requireActual<object>('expo-router/react-navigation'),
);

let model: AddressParams<ClientsAddress>;
const List = () => {
  model = useAddressParams(CLIENTS_ADDRESS);
  const { show, sort, q } = model.value;
  return <Text>{`${show}|${sort}|${q}`}</Text>;
};
const open = (initialUrl: string) =>
  renderRouter({ clients: List, other: () => null }, { initialUrl });

describe('screen choices in a route on the phone', () => {
  it('opens a link on its choices', async () => {
    await open('/clients?show=attention&sort=name&q=adn');
    expect(screen.getByText('attention|name|adn')).toBeTruthy();
  });

  it('ignores a value it does not know, and a repeated one', async () => {
    await open('/clients?show=nope&sort=name&sort=status');
    expect(screen.getByText('all|status|')).toBeTruthy();
  });

  it('keeps two choices made at once, adds no step back, and clears one at its default', async () => {
    await open('/clients');
    await act(() => {
      model.set({ show: 'new' });
      model.set({ q: 'adn' });
    });
    expect(screen.getByText('new|status|adn')).toBeTruthy();
    expect(screen).toHaveSearchParams({ show: 'new', q: 'adn' });
    expect(router.canGoBack()).toBe(false);
    await act(() => model.set({ show: 'all' }));
    expect(screen.getByText('all|status|adn')).toBeTruthy();
  });

  it('follows a link that lands while the list is open', async () => {
    await open('/clients?show=new');
    await act(() => router.navigate('/clients?show=onTrack'));
    expect(screen.getByText('onTrack|status|')).toBeTruthy();
  });
});
