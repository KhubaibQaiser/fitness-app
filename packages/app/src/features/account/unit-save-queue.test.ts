import { describe, expect, it, vi } from 'vitest';
import type { UnitPrefs } from '@gymos/contracts';
import { createUnitSaveQueue } from './unit-save-queue';

const start: UnitPrefs = { weight: 'kg', height: 'cm', length: 'cm' };

/** A fake server: `send` stores what the caller sends and resolves or rejects when told to. */
const setup = () => {
  let server: UnitPrefs = { ...start };
  const sent: UnitPrefs[] = [];
  const gates: { ok: () => void; fail: () => void }[] = [];
  const events: string[] = [];
  const queue = createUnitSaveQueue({
    read: () => server,
    send: (prefs) => {
      sent.push(prefs);
      return new Promise<void>((resolve, reject) => {
        gates.push({
          ok: () => {
            server = prefs;
            resolve();
          },
          fail: () => reject(new Error('offline')),
        });
      });
    },
    onStart: (u) => events.push(`start ${u}`),
    onOk: (u) => events.push(`ok ${u}`),
    onFail: (u) => events.push(`fail ${u}`),
    onIdle: (u) => events.push(`idle ${u}`),
  });
  return { queue, sent, gates, events };
};
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('createUnitSaveQueue', () => {
  it('two quick picks on one row end on the last pick and the shown value clears once', async () => {
    const { queue, sent, gates, events } = setup();
    void queue.pick('weight', 'lb', false);
    void queue.pick('weight', 'kg', false);
    await tick();
    expect(sent).toHaveLength(1); // the second waits for the first
    gates[0]?.ok();
    await tick();
    gates[1]?.ok();
    await tick();
    expect(sent.map((p) => p.weight)).toEqual(['lb', 'kg']);
    expect(events.filter((e) => e === 'idle weight')).toHaveLength(1);
    expect(events.at(-1)).toBe('idle weight');
  });

  it('sends only the changed unit, merged onto the latest server data', async () => {
    const { queue, sent, gates } = setup();
    void queue.pick('weight', 'lb', false);
    void queue.pick('height', 'ft_in', false);
    await tick();
    gates[0]?.ok();
    await tick();
    expect(sent[1]).toEqual({ weight: 'lb', height: 'ft_in', length: 'cm' });
  });

  it('a failed weight save rolls back only the weight and the next save does not carry it', async () => {
    const { queue, sent, gates, events } = setup();
    void queue.pick('weight', 'lb', false);
    void queue.pick('height', 'ft_in', false);
    await tick();
    gates[0]?.fail();
    await tick();
    gates[1]?.ok();
    await tick();
    expect(sent[1]).toEqual({ weight: 'kg', height: 'ft_in', length: 'cm' });
    expect(events).toContain('fail weight');
    expect(events).not.toContain('fail height');
    expect(events).toContain('idle weight');
  });

  it('refuses a pick while the units are off or not loaded', () => {
    const { queue, sent } = setup();
    expect(queue.pick('weight', 'lb', true)).toBeNull();
    expect(sent).toHaveLength(0);
    const unloaded = createUnitSaveQueue({
      read: () => undefined,
      send: vi.fn(),
      onStart: vi.fn(),
      onOk: vi.fn(),
      onFail: vi.fn(),
      onIdle: vi.fn(),
    });
    expect(unloaded.pick('weight', 'lb', false)).toBeNull();
  });
});
