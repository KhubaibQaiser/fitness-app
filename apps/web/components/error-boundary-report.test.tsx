import { describe, expect, it, vi } from 'vitest';
import { AppErrorBoundary } from '@gymos/ui';

vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));

const caught = (onError?: (error: Error) => void) => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const error = new TypeError('boom');
  new AppErrorBoundary({ children: null, onError }).componentDidCatch(error, {
    componentStack: '',
  });
  return error;
};

describe('AppErrorBoundary', () => {
  it('hands what it caught to onError, once', () => {
    const onError = vi.fn();
    const error = caught(onError);
    expect(onError.mock.calls).toEqual([[error]]);
  });

  it('works without onError', () => {
    expect(() => caught()).not.toThrow();
  });
});
