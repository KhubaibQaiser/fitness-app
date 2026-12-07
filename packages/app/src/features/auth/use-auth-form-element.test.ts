import { beforeEach, describe, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime, unmount } from '../../glass-deck/fake-react-test-runtime';

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);
class FakeForm {
  noValidate = false;
  inert = false;
  listeners: Record<string, ((event: Event) => void)[]> = {};
  primary = {
    attrs: {} as Record<string, string>,
    setAttribute(name: string, value: string) {
      this.attrs[name] = value;
    },
  };
  addEventListener(type: string, fn: (event: Event) => void) {
    if (!(this.listeners[type] ??= []).includes(fn)) this.listeners[type].push(fn);
  }
  removeEventListener(type: string, fn: (event: Event) => void) {
    this.listeners[type] = (this.listeners[type] ?? []).filter((one) => one !== fn);
  }
  querySelector(selector: string) {
    return selector === '.gd-auth-go button' ? this.primary : null;
  }
}
vi.stubGlobal('HTMLFormElement', FakeForm);

beforeEach(() => resetRuntime());

describe('the panel’s content as a form (auth 8.2, 9)', () => {
  it('turns the browser’s validation off, makes the primary the submit button and stops the page load', async () => {
    const { useAuthFormElement } = await import('./use-auth-form-element');
    const form = new FakeForm();
    render(() => useAuthFormElement({ current: form as never }, false));
    commit();
    expect(form.noValidate).toBe(true);
    expect(form.primary.attrs).toEqual({ type: 'submit' });
    const event = { preventDefault: vi.fn() };
    form.listeners.submit?.forEach((fn) => fn(event as never));
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
    unmount();
    expect(form.listeners.submit).toEqual([]);
  });
  it('is inert from success on, so nothing typed or pressed reaches it (PR A4 fix round 1, item 2)', async () => {
    const { useAuthFormElement } = await import('./use-auth-form-element');
    const form = new FakeForm();
    render(() => useAuthFormElement({ current: form as never }, false));
    commit();
    expect(form.inert).toBe(false);
    resetRuntime();
    render(() => useAuthFormElement({ current: form as never }, true));
    commit();
    expect(form.inert).toBe(true);
  });
  it('does nothing before the form is drawn', async () => {
    const { useAuthFormElement } = await import('./use-auth-form-element');
    render(() => useAuthFormElement({ current: null }, false));
    expect(() => commit()).not.toThrow();
  });
});
