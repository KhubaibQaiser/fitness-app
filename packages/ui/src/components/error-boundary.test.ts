import { isValidElement, type ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { AppErrorBoundary } from './error-boundary';
import { Screen } from './screen';
import { ErrorState } from './states';

// The boundary's two drawings are named here, not rendered: this package's tests have no renderer.
vi.mock('./screen', () => ({ Screen: () => null }));
vi.mock('./states', () => ({ ErrorState: () => null }));

/** A boundary that has caught an error, with `setState` watched in place of a mounted tree. */
const caught = (props: Omit<AppErrorBoundary['props'], 'children'>) => {
  const boundary = new AppErrorBoundary({ ...props, children: 'the screen' });
  boundary.state = AppErrorBoundary.getDerivedStateFromError(new Error('boom'));
  const setState = vi.spyOn(boundary, 'setState').mockImplementation(() => undefined);
  return { boundary, setState };
};

type StateProps = { message: string; retry: () => void };

describe('AppErrorBoundary', () => {
  it('draws the children while nothing has thrown', () => {
    expect(new AppErrorBoundary({ children: 'the screen' }).render()).toBe('the screen');
  });

  it('draws the given fallback, whose retry clears the caught error', () => {
    let retry: (() => void) | undefined;
    const { boundary, setState } = caught({
      fallback: (again) => {
        retry = again;
        return 'own error state';
      },
    });

    expect(boundary.render()).toBe('own error state');
    retry?.();
    expect(setState).toHaveBeenCalledWith({ error: null });
  });

  it('without a fallback draws the default error screen, with a retry', () => {
    const { boundary, setState } = caught({ fallbackTitle: 'Screen title' });
    const screen = boundary.render();

    if (!isValidElement<{ chrome: string; children: ReactElement<StateProps> }>(screen)) {
      throw new Error('expected an element');
    }
    expect(screen.type).toBe(Screen);
    expect(screen.props.chrome).toBe('bare');
    const state = screen.props.children;
    expect(state.type).toBe(ErrorState);
    expect(state.props.message).toBe('Screen title');
    state.props.retry();
    expect(setState).toHaveBeenCalledWith({ error: null });
  });
});
