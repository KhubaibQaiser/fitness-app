import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps, ReactNode } from 'react';
import { PortalProvider } from 'tamagui';
import type * as TamaguiModule from 'tamagui';
import { tamaguiConfig, TamaguiProvider } from '@gymos/ui';
import type * as ConfirmDialogModule from '../../../../packages/ui/src/components/confirm-dialog/confirm-dialog';

/**
 * F5b review 2, non-blocking 4: the web ConfirmDialog itself (`confirm-dialog.tsx`, not the phone's
 * system alert): its names, and the callbacks for Cancel, the action and Escape. Tamagui turns Escape into
 * `onOpenChange(false)` on the AlertDialog root, so the test keeps that handler to call it the same way.
 */

let mockOnOpenChange: ((open: boolean) => void) | undefined;
jest.mock('tamagui', () => {
  const actual = jest.requireActual<typeof TamaguiModule>('tamagui');
  const Real = actual.AlertDialog;
  const Spy = (props: ComponentProps<typeof Real>) => {
    mockOnOpenChange = props.onOpenChange;
    return <Real {...props} />;
  };
  return { ...actual, AlertDialog: Object.assign(Spy, Real) };
});

const { ConfirmDialog } = jest.requireActual<typeof ConfirmDialogModule>(
  '../../../../packages/ui/src/components/confirm-dialog/confirm-dialog.tsx',
);

const Providers = ({ children }: { children: ReactNode }) => (
  <TamaguiProvider config={tamaguiConfig} defaultTheme="light">
    <PortalProvider shouldAddRootHost>{children}</PortalProvider>
  </TamaguiProvider>
);

const props = {
  title: 'Delete the draft plan for Demo client 14?',
  description: 'The draft is deleted. The published plan stays as it is.',
  confirmLabel: 'Delete draft',
};

const setup = async () => {
  const onCancel = jest.fn();
  const onConfirm = jest.fn();
  await render(<ConfirmDialog open {...props} onCancel={onCancel} onConfirm={onConfirm} />, {
    wrapper: Providers,
  });
  await screen.findByText(props.title);
  return { onCancel, onConfirm };
};

describe('the web ConfirmDialog', () => {
  it('shows its question and body, and names its buttons by their labels', async () => {
    await setup();
    expect(screen.getByText(props.description)).toBeTruthy();
    expect(screen.getByText('Cancel')).toBeTruthy();
    expect(screen.getByText('Delete draft')).toBeTruthy();
    expect(screen.queryByLabelText('Dialog Close')).toBeNull();
  });

  it('calls only onConfirm for the action, and only onCancel for Cancel, once each', async () => {
    const { onCancel, onConfirm } = await setup();
    await fireEvent.press(screen.getByText('Delete draft'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('calls onCancel once on Escape, and never onConfirm', async () => {
    const { onCancel, onConfirm } = await setup();
    expect(mockOnOpenChange).toBeDefined();
    await act(() => mockOnOpenChange?.(false));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
