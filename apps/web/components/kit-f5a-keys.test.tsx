// @vitest-environment jsdom
import { act, Profiler, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type * as UiKit from '@gymos/ui';

// The web build aliases react-native to react-native-web and react-native-svg to Tamagui's (next.config.mjs).
vi.mock('react-native', () => vi.importActual('react-native-web'));
vi.mock('react-native-svg', () => vi.importActual('@tamagui/react-native-svg'));
vi.mock('react-native-ui-datepicker', () => ({
  default: () => null,
  useDefaultStyles: () => ({}),
}));

/**
 * F5a fix round 1 on web, in a DOM: the kit's div-drawn controls answer the keyboard (B1, WCAG 2.1.1), a
 * control on a hovered row takes `border.controlStrong` while rows stay static (B2), and the menu, switch,
 * queue row and segmented-control paths the review found untested (N4, N5, N7).
 */

// jsdom has no media queries: the window is `width` wide.
let width = 1440;
const fits = (query: string) =>
  [...query.matchAll(/(min|max)-width:\s*([\d.]+)/g)].every(([, kind, px]) =>
    kind === 'min' ? width >= Number(px) : width <= Number(px),
  );
const mediaSubs = new Set<() => void>();
type Listener = (e: { matches: boolean }) => void;

let ui: typeof UiKit;
beforeAll(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = (query: string) => {
    const own = new Map<Listener, () => void>();
    const mql = {
      media: query,
      onchange: null,
      get matches() {
        return fits(query);
      },
      addListener: (fn: Listener) => {
        const run = () => fn(mql);
        own.set(fn, run);
        mediaSubs.add(run);
      },
      removeListener: (fn: Listener) => {
        const run = own.get(fn);
        if (run) mediaSubs.delete(run);
      },
      addEventListener: (_: string, fn: Listener) => mql.addListener(fn),
      removeEventListener: (_: string, fn: Listener) => mql.removeListener(fn),
      dispatchEvent: () => false,
    };
    return mql as unknown as MediaQueryList;
  };
  ui = await import('@gymos/ui');
}, 30_000);

// act's async form also flushes what Tamagui's popover and sheet queue after the event.
const flush = (run: () => void) =>
  act(async () => {
    run();
    await Promise.resolve();
  });
const must = <T,>(value: T | null | undefined): T => {
  if (value == null) throw new Error('expected an element');
  return value;
};

let root: Root | undefined;
let host: HTMLElement | undefined;
const mount = async (node: ReactNode) => {
  host = document.createElement('div');
  document.body.append(host);
  const r = createRoot(host);
  root = r;
  await flush(() => {
    r.render(
      <ui.TamaguiProvider config={ui.tamaguiConfig} defaultTheme="light">
        {node}
      </ui.TamaguiProvider>,
    );
  });
};
afterEach(async () => {
  await flush(() => {
    root?.unmount();
  });
  host?.remove();
  document.body.innerHTML = '';
  width = 1440;
  vi.restoreAllMocks();
});

const press = async (el: Element, key: string) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  await flush(() => el.dispatchEvent(event));
  return event;
};
const click = (el: Element) =>
  flush(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })));
const role = (name: string, label?: string) => {
  const all = [...document.querySelectorAll<HTMLElement>(`[role="${name}"]`)];
  const found =
    label === undefined
      ? all[0]
      : all.find((el) => (el.getAttribute('aria-label') ?? el.textContent) === label);
  if (!found) throw new Error(`no ${name} "${label ?? ''}"`);
  return found;
};

describe('B1: the keyboard presses each div-drawn control on web', () => {
  it('toggles the Material switch with Enter and Space, and not while disabled', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const onChange = vi.fn();
    const locked = vi.fn();
    await mount(
      <>
        <ui.IosSwitch checked onCheckedChange={onChange} aria-label="Weekly summary" />
        <ui.IosSwitch checked={false} onCheckedChange={locked} aria-label="Locked" disabled />
      </>,
    );
    const toggle = role('switch', 'Weekly summary');
    await click(toggle);
    expect((await press(toggle, 'Enter')).defaultPrevented).toBe(true);
    expect((await press(toggle, ' ')).defaultPrevented).toBe(true);
    await press(toggle, 'a');
    expect(onChange.mock.calls).toEqual([[false], [false], [false]]);
    await click(role('switch', 'Locked'));
    await press(role('switch', 'Locked'), 'Enter');
    expect(locked).not.toHaveBeenCalled();
  });

  it('presses the filter chip and toggles the checkbox chip', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const onPress = vi.fn();
    const onChange = vi.fn();
    await mount(
      <>
        <ui.FilterChip label="Overdue" pressed={false} onPress={onPress} />
        <ui.CheckboxChip label="Vegetarian" checked onCheckedChange={onChange} />
      </>,
    );
    await press(role('button', 'Overdue'), 'Enter');
    await press(role('button', 'Overdue'), ' ');
    await press(role('checkbox'), ' ');
    expect(onPress).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenCalledWith(false);
  });

  it('follows the radio pattern in the segments: one tab stop, arrows move the check and focus', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const onChange = vi.fn();
    const options = [
      { value: 'w', label: 'Week' },
      { value: 'm', label: 'Month' },
      { value: 'y', label: 'Year' },
    ];
    await mount(
      <ui.SegmentedControl options={options} value="m" onChange={onChange} ariaLabel="Range" />,
    );
    const radios = [...document.querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1]);
    await press(must(radios[1]), 'ArrowRight');
    expect(document.activeElement).toBe(radios[2]);
    await press(must(radios[0]), 'ArrowLeft');
    expect(document.activeElement).toBe(radios[2]);
    await press(must(radios[2]), 'ArrowDown');
    await press(must(radios[0]), ' ');
    expect(onChange.mock.calls).toEqual([['y'], ['y'], ['w'], ['w']]);
  });

  it('swaps left and right in the segments in right to left', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    // jsdom doesn't inherit `direction` from a dir="rtl" ancestor, as a browser does; supply it.
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
      const style = real(el, pseudo);
      if (!el.closest('[dir="rtl"]')) return style;
      return new Proxy(style, {
        get: (target, key) => {
          if (key === 'direction') return 'rtl';
          const value: unknown = Reflect.get(target, key);
          return typeof value === 'function' ? (value as () => unknown).bind(target) : value;
        },
      });
    });
    const onChange = vi.fn();
    const options = [
      { value: 'w', label: 'Week' },
      { value: 'm', label: 'Month' },
      { value: 'y', label: 'Year' },
    ];
    await mount(
      <div dir="rtl">
        <ui.SegmentedControl options={options} value="m" onChange={onChange} ariaLabel="Range" />
      </div>,
    );
    const radios = [...document.querySelectorAll<HTMLElement>('[role="radio"]')];
    // ArrowRight goes back to Week, the right-hand segment in right to left; ArrowLeft goes on to Year.
    await press(must(radios[1]), 'ArrowRight');
    expect(document.activeElement).toBe(radios[0]);
    await press(must(radios[1]), 'ArrowLeft');
    expect(document.activeElement).toBe(radios[2]);
    // Up and down keep their order.
    await press(must(radios[1]), 'ArrowDown');
    expect(onChange.mock.calls).toEqual([['w'], ['y'], ['y']]);
  });

  it('opens rows with Enter, as links do, and leaves Space and nested keys alone', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const list = vi.fn();
    const note = vi.fn();
    const queue = vi.fn();
    await mount(
      <>
        <ui.ListRow title="Units" subtitle="Metric · kg, cm" onPress={list} />
        <ui.NotificationRow title="Demo client 22 checked in" time="2 h ago" onPress={note} />
        <ui.QueueRow clientId="c22" name="Demo client 22" reason="Weighed" onPress={queue} />
      </>,
    );
    await press(role('link', 'Units, Metric · kg, cm'), 'Enter');
    await press(role('link', 'Units, Metric · kg, cm'), ' ');
    await press(role('link', 'Demo client 22 checked in. 2 h ago'), 'Enter');
    await press(role('link', 'Demo client 22'), 'Enter');
    // A key on a child of the row link isn't the row's.
    await press(must(role('link', 'Units, Metric · kg, cm').firstElementChild), 'Enter');
    expect([list, note, queue].map((fn) => fn.mock.calls.length)).toEqual([1, 1, 1]);
  });
});

describe('the menu on web (N7)', () => {
  it('opens a popover menu, selects with a click or a key, and closes', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    vi.spyOn(console, 'warn').mockImplementation(vi.fn());
    const edit = vi.fn();
    await mount(<ui.Menu label="More actions" items={[{ label: 'Edit goal', onSelect: edit }]} />);
    const trigger = role('button', 'More actions');
    await click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(role('menu').getAttribute('aria-label')).toBe('More actions');
    await click(role('menuitem'));
    expect(edit).toHaveBeenCalledTimes(1);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    await click(trigger);
    await press(role('menuitem'), 'Enter');
    expect(edit).toHaveBeenCalledTimes(2);
    await click(trigger);
    expect((await press(role('menuitem'), ' ')).defaultPrevented).toBe(true);
    expect(edit).toHaveBeenCalledTimes(3);
  });

  it('opens as a bottom sheet named by its title below 744 px', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    vi.spyOn(console, 'warn').mockImplementation(vi.fn());
    width = 390;
    await flush(() => {
      mediaSubs.forEach((run) => run());
    });
    await mount(
      <ui.Menu
        label="More actions for Demo client 14"
        title="Demo client 14"
        items={[{ label: 'Edit goal', onSelect: vi.fn() }]}
      />,
    );
    await click(role('button', 'More actions for Demo client 14'));
    await vi.waitFor(() => expect(role('dialog', 'Demo client 14')).toBeTruthy());
    expect(role('menuitem').style.minHeight || getComputedStyle(role('menuitem')).minHeight).toBe(
      '48px',
    );
    width = 1440;
    await flush(() => {
      mediaSubs.forEach((run) => run());
    });
  });
});

describe('queue row presses on web (N5)', () => {
  it('opens the row once from its name, and never from the trailing action', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const onPress = vi.fn();
    await mount(
      <ui.QueueRow
        clientId="c22"
        name="Demo client 22"
        reason="Weighed"
        onPress={onPress}
        emphasis="lead"
        action={<a href="#log">Log weight</a>}
      />,
    );
    await click(must(document.querySelector('a[href="#log"]')));
    expect(onPress).not.toHaveBeenCalled();
    await click(role('link', 'Demo client 22'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('a control in a pressable list or notification row on web', () => {
  it("is the control's alone, by click and by Enter, while the rest of the row still opens it", async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const list = vi.fn();
    const note = vi.fn();
    const own = vi.fn();
    await mount(
      <>
        <ui.ListRow
          title="Units"
          onPress={list}
          trailing={
            <button type="button" onClick={own}>
              Change
            </button>
          }
        />
        <ui.NotificationRow
          title="Demo client 22 checked in"
          time="2 h ago"
          onPress={note}
          trailing={
            <button type="button" onClick={own}>
              Dismiss
            </button>
          }
        />
        <ui.ListRow title="Plan" onPress={list} trailing={<span>Draft</span>} />
      </>,
    );
    for (const name of ['Change', 'Dismiss']) {
      const button = must(
        [...document.querySelectorAll('button')].find((b) => b.textContent === name),
      );
      await click(button);
      // A browser turns Enter on a real button into a click on it, which bubbles; jsdom doesn't, so send both.
      await press(button, 'Enter');
      await click(button);
    }
    expect(own).toHaveBeenCalledTimes(4);
    expect([list, note].map((fn) => fn.mock.calls.length)).toEqual([0, 0]);
    // Words in the trailing slot aren't a control: a click there opens the row.
    await click(
      must([...document.querySelectorAll('span')].find((s) => s.textContent === 'Draft')),
    );
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('never opens from a portal or a label inside the row, the way a menu, sheet or dialog renders', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const queue = vi.fn();
    const list = vi.fn();
    await mount(
      <>
        <ui.QueueRow
          clientId="c22"
          name="Demo client 22"
          reason="Weighed"
          onPress={queue}
          emphasis="lead"
          action={createPortal(<p>Sheet title</p>, document.body)}
        />
        <ui.ListRow
          title="Units"
          onPress={list}
          trailing={
            <label>
              <input type="checkbox" /> Metric
            </label>
          }
        />
      </>,
    );
    // React bubbles a portal's click through the row; the DOM walk never meets the row.
    await click(
      must([...document.querySelectorAll('p')].find((p) => p.textContent === 'Sheet title')),
    );
    expect(queue).not.toHaveBeenCalled();
    await click(must(document.querySelector('label')));
    expect(list).not.toHaveBeenCalled();
    await click(role('link', 'Demo client 22'));
    expect(queue).toHaveBeenCalledTimes(1);
  });
});

describe('B2: controls on a hovered or pressed row (web, static)', () => {
  it('gives the secondary button, chip, icon button and switch track in a row the strong border on the row hover and press, by CSS only', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    await mount(
      <ui.ListRow
        title="Demo client 22"
        onPress={vi.fn()}
        trailing={
          <>
            <ui.OutlineButton density="sm" onPress={vi.fn()}>
              Message
            </ui.OutlineButton>
            <ui.FilterChip label="Flag" pressed={false} onPress={vi.fn()} />
            <ui.IconButton tone="ghost" aria-label="Close" onPress={vi.fn()} />
            <ui.IosSwitch checked={false} onCheckedChange={vi.fn()} aria-label="Remind" />
          </>
        }
      />,
    );
    const row = role('link', 'Demo client 22');
    // ponytail: Tamagui's internal group class; this line fails if an upgrade renames it.
    expect(row.classList).toContain('t_group_row');
    const rules = [...document.styleSheets].flatMap((sheet) =>
      [...sheet.cssRules].map((rule) => rule.cssText),
    );
    // The border may sit on the control's own element or, for the switch, on its track inside.
    const strong = (control: HTMLElement, state: string) => {
      const classes = [control, ...control.querySelectorAll('*')].flatMap((el) => [
        ...el.classList,
      ]);
      return rules.filter(
        (rule) =>
          rule.includes(`.t_group_row${state}`) &&
          rule.includes('borderControlStrong') &&
          classes.some((c) => rule.includes(`.${c}`)),
      );
    };
    for (const control of [
      role('button', 'Message'),
      role('button', 'Flag'),
      role('button', 'Close'),
      role('switch', 'Remind'),
    ]) {
      expect(strong(control, ':hover')).toHaveLength(1);
      expect(strong(control, ':active')).toHaveLength(1);
    }
  });

  it('keeps rows static: a hovered row holding a control commits no more than a bare row', async () => {
    vi.spyOn(console, 'error').mockImplementation(vi.fn());
    const hoverCommits = async (trailing?: ReactNode) => {
      const renders = vi.fn();
      await mount(
        <Profiler id="row" onRender={renders}>
          <ui.ListRow title="Demo client 22" onPress={vi.fn()} trailing={trailing} />
        </Profiler>,
      );
      // Let mount-time effects settle, so any later commit comes from the hover.
      await act(() => new Promise<void>((done) => setTimeout(done, 50)));
      renders.mockClear();
      const row = role('link', 'Demo client 22');
      await flush(() => {
        for (const type of ['pointerover', 'pointerenter', 'mouseover', 'mouseenter']) {
          row.dispatchEvent(new MouseEvent(type, { bubbles: true }));
        }
      });
      await flush(() => {
        root?.unmount();
      });
      document.body.innerHTML = '';
      return renders.mock.calls.length;
    };
    const bare = await hoverCommits();
    const withControls = await hoverCommits(
      <>
        <ui.OutlineButton density="sm" onPress={vi.fn()}>
          Message
        </ui.OutlineButton>
        <ui.FilterChip label="Flag" pressed={false} onPress={vi.fn()} />
      </>,
    );
    // A bare pressable row already commits once on hover (Tamagui's own); the group class adds nothing.
    expect(withControls).toBe(bare);
  });
});
