import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime } from './fake-react-test-runtime';

vi.mock('react', async () => (await import('./fake-react-test-runtime')).fakeReact);
class FakeInput {
  attrs: Record<string, string> = {};
  setAttribute(name: string, value: string) {
    this.attrs[name] = value;
  }
}
vi.stubGlobal('HTMLInputElement', FakeInput);

beforeEach(() => resetRuntime());

describe('the code input on the web (doc 9.13)', () => {
  it('carries pattern="[0-9]*", which React Native Web’s TextInput has no prop for', async () => {
    const { useGdCodePattern } = await import('./use-gd-code-pattern');
    const input = new FakeInput();
    render(() => useGdCodePattern({ current: input as never }));
    commit();
    expect(input.attrs).toEqual({ pattern: '[0-9]*' });
  });
});
