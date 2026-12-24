import { beforeEach, expect, it, vi } from 'vitest';
import { render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';
import { onLeaving } from '../../lib/leaving';
import { useAppRouter } from './use-app-router';

const calls = vi.hoisted(() => [] as string[]);
vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
vi.mock('solito/navigation', () => ({
  useRouter: () => ({
    push: () => calls.push('push'),
    replace: () => calls.push('replace'),
    back: () => calls.push('back'),
  }),
}));

beforeEach(() => {
  resetRuntime();
  calls.length = 0;
  vi.stubGlobal('window', { location: { pathname: '/clients' } });
});

it.each(['push', 'replace', 'back'] as const)(
  'tells a waiting address write to stop before it starts to %s',
  (move) => {
    const stop = onLeaving(() => calls.push('leaving'));
    render(useAppRouter)[move]('/clients/c1');
    stop();
    render(useAppRouter)[move]('/clients/c1');
    expect(calls).toEqual(['leaving', move, move]);
  },
);
