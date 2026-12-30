import { act, renderHook } from '@testing-library/react-native';
import { useNativeSignature } from '../../../../packages/ui/src/components/signature-pad/use-native-signature.native';
import { useSignatureColours } from '../../../../packages/ui/src/components/signature-pad/use-signature-colours.native';

jest.mock(
  '../../../../packages/ui/src/components/signature-pad/use-signature-colours.native',
  () => ({
    useSignatureColours: jest.fn(),
  }),
);

it('clears the signature on a colour change and uses the latest callback when clearing or drawing', async () => {
  const colours = jest.mocked(useSignatureColours);
  const first = jest.fn();
  const latest = jest.fn();
  colours.mockReturnValue({ paper: '#fff', ink: '#111' });
  const { result, rerender } = await renderHook(
    ({ onChange }: { onChange: (png: string | null) => void }) => useNativeSignature(onChange),
    { initialProps: { onChange: first } },
  );

  const initialKey = result.current.surfaceKey;
  await act(() => result.current.clear());
  expect(result.current.surfaceKey).toBe(initialKey);
  expect(first).not.toHaveBeenCalled();

  await act(() => result.current.onSurfaceChange('UE5H'));
  expect(result.current.signed).toBe(true);
  expect(first.mock.calls).toEqual([['UE5H']]);
  await rerender({ onChange: latest });
  expect(result.current.surfaceKey).toBe(initialKey);
  expect(result.current.signed).toBe(true);
  expect(latest).not.toHaveBeenCalled();

  colours.mockReturnValue({ paper: '#111', ink: '#fff' });
  await rerender({ onChange: latest });
  const themeKey = result.current.surfaceKey;
  expect(themeKey).not.toBe(initialKey);
  expect(result.current.signed).toBe(false);
  expect(latest.mock.calls).toEqual([[null]]);
  await rerender({ onChange: latest });
  expect(latest).toHaveBeenCalledTimes(1);

  await act(() => result.current.onSurfaceChange('QUJD'));
  expect(result.current.signed).toBe(true);
  await act(() => result.current.clear());
  const clearedKey = result.current.surfaceKey;
  expect(clearedKey).not.toBe(themeKey);
  expect(result.current.signed).toBe(false);
  await act(() => result.current.clear());
  expect(result.current.surfaceKey).toBe(clearedKey);
  expect(latest.mock.calls).toEqual([[null], ['QUJD'], [null]]);
  expect(first).toHaveBeenCalledTimes(1);
});
