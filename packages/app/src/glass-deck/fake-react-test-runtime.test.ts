import { beforeEach, expect, it } from 'vitest';
import { commit, fakeReact, render, resetRuntime } from './fake-react-test-runtime';

beforeEach(resetRuntime);

it('uses the latest committed Effect Event callback without rerunning a stable effect', () => {
  const spoken: string[] = [];
  const draw = (line: string, due: boolean) => {
    const speak = fakeReact.useEffectEvent((punctuation: string) =>
      spoken.push(line + punctuation),
    );
    fakeReact.useEffect(() => {
      if (due) speak('.');
    }, [due]);
    return speak;
  };

  const first = render(() => draw('First', false));
  commit();
  render(() => draw('Discarded', true));
  first('!');
  expect(spoken).toEqual(['First!']);

  render(() => draw('Next', true));
  commit();
  render(() => draw('Current', true));
  commit();
  first('?');
  expect(spoken).toEqual(['First!', 'Next.', 'Current?']);
});

it('rejects an Effect Event during render and calls its callback without a receiver', () => {
  const currentReceiver = function (this: unknown) {
    return this;
  };
  const event = render(() => fakeReact.useEffectEvent(currentReceiver));
  commit();

  expect(() => render(event)).toThrow('Cannot call an Effect Event during render');
  expect(event()).toBeUndefined();
});
