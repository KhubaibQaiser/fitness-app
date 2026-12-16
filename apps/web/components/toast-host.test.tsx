// @vitest-environment jsdom
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => vi.importActual('react-native-web'));

const { TamaguiProvider } = await import('tamagui');
const { config } = await import('@gymos/ui/tamagui-config');
const { ToastHost, dismissToasts, toast } =
  await import('../../../packages/ui/src/components/toast-host');

beforeAll(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

const cards = () => document.querySelectorAll('[data-testid="gymos-toast"]');

const mount = (node: ReactNode) => {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  act(() => {
    root.render(
      <TamaguiProvider config={config} defaultTheme="light">
        {node}
      </TamaguiProvider>,
    );
  });
  return root;
};

describe('ToastHost (ADR-0030)', () => {
  let root: Root | undefined;

  afterEach(() => {
    act(() => {
      dismissToasts();
      root?.unmount();
    });
    root = undefined;
    document.body.innerHTML = '';
  });

  it('shows a toast called from outside the tree', () => {
    root = mount(<ToastHost />);
    act(() => {
      toast('Your session ended. Sign in again.');
    });
    expect(document.body.textContent).toContain('Your session ended. Sign in again.');
    expect(cards()).toHaveLength(1);
  });

  it('keeps the toast when the screen that triggered it unmounts', () => {
    const Screen = () => {
      const [on, setOn] = useState(true);
      return on ? (
        <button
          type="button"
          onClick={() => {
            toast('Still here');
            setOn(false);
          }}
        >
          go
        </button>
      ) : null;
    };
    root = mount(
      <>
        <ToastHost />
        <Screen />
      </>,
    );
    act(() => {
      document.querySelector('button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(document.querySelector('button')).toBeNull();
    expect(document.body.textContent).toContain('Still here');
  });

  it('shows an error toast from toast.error', () => {
    root = mount(<ToastHost />);
    act(() => {
      toast.error('Could not save. Try again.');
    });
    expect(document.body.textContent).toContain('Could not save. Try again.');
  });

  it('does not draw a third card', () => {
    root = mount(<ToastHost />);
    act(() => {
      toast('One');
      toast('Two');
      toast('Three');
    });
    expect(cards()).toHaveLength(2);
    expect(document.body.textContent).toContain('Three');
    expect(document.body.textContent).toContain('Two');
    expect(document.body.textContent).not.toContain('One');
  });
});
