import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { commit, render, resetRuntime } from '../../glass-deck/fake-react-test-runtime';

vi.mock('react', async () => (await import('../../glass-deck/fake-react-test-runtime')).fakeReact);

const { usePlanDeckOptionSheet } = await import('./use-plan-deck-option-sheet');

class FakeElement {
  focus = vi.fn();
  scrollIntoView = vi.fn();
}
class FakeSheet extends FakeElement {
  line = new FakeElement();
  querySelector = (selector: string) => (selector === '.sh-links + .nf' ? this.line : null);
}

const sheet = new FakeSheet();
const show = (error: string | null) => {
  const model = render(() =>
    usePlanDeckOptionSheet(true, {
      refocus: { current: null },
      renew: { planId: 'p1', optionKey: '1.2', error, lost: false, retry: null, isAway: false },
    }),
  );
  Object.assign(model.body, { current: sheet });
  commit();
};

beforeEach(() => {
  resetRuntime();
  vi.stubGlobal('HTMLElement', FakeElement);
  sheet.line = new FakeElement();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

it('a new meal that failed brings its line into view, above the sheet buttons', () => {
  show(null);
  expect(sheet.line.scrollIntoView).not.toHaveBeenCalled();
  show("Couldn't");
  show("Couldn't");
  expect(sheet.line.scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
});
