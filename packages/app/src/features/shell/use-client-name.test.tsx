// @vitest-environment jsdom
import { act, createRef, useImperativeHandle, type Ref } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useClientName } from './use-client-name';

const api = vi.hoisted(() => {
  const detail: { name: string | undefined; userId: string | undefined } = {
    name: undefined,
    userId: undefined,
  };
  return {
    detail,
    remember: vi.fn<(userId: string, client: { id: string; name: string }) => void>(),
  };
});

vi.mock('../../api', () => ({
  useClientDetail: () =>
    api.detail.name === undefined ? {} : { data: { client: { name: api.detail.name } } },
  useMe: () => (api.detail.userId === undefined ? {} : { data: { userId: api.detail.userId } }),
}));
vi.mock('./recent-clients', () => ({ rememberClient: api.remember }));

let root: Root | undefined;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  root = createRoot(document.createElement('div'));
  api.detail.name = undefined;
  api.detail.userId = undefined;
  api.remember.mockClear();
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  vi.unstubAllGlobals();
});

const Probe = ({ clientId, ref }: { clientId: string; ref: Ref<{ name: string }> }) => {
  const name = useClientName(clientId);
  useImperativeHandle(ref, () => ({ name }), [name]);
  return null;
};

it('names the client as soon as it loads and records recents only for a known coach', () => {
  const ref = createRef<{ name: string }>();
  const render = (clientId: string) =>
    act(() => root?.render(<Probe ref={ref} clientId={clientId} />));

  render('c1');
  expect(ref.current?.name).toBe('Client');
  expect(api.remember).not.toHaveBeenCalled();

  api.detail.userId = 'coach-a';
  render('c1');
  expect(ref.current?.name).toBe('Client');
  expect(api.remember).not.toHaveBeenCalled();

  api.detail.userId = undefined;
  api.detail.name = 'Ana';
  render('c1');
  expect(ref.current?.name).toBe('Ana');
  expect(api.remember).not.toHaveBeenCalled();

  api.detail.userId = 'coach-a';
  render('c1');
  render('c1');
  expect(api.remember).toHaveBeenCalledExactlyOnceWith('coach-a', { id: 'c1', name: 'Ana' });

  render('c2');
  expect(api.remember).toHaveBeenLastCalledWith('coach-a', { id: 'c2', name: 'Ana' });

  api.detail.userId = 'coach-b';
  render('c2');
  expect(api.remember).toHaveBeenLastCalledWith('coach-b', { id: 'c2', name: 'Ana' });

  api.detail.name = 'Ben';
  render('c2');
  expect(ref.current?.name).toBe('Ben');
  expect(api.remember).toHaveBeenLastCalledWith('coach-b', { id: 'c2', name: 'Ben' });
});
