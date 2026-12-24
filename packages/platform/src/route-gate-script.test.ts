import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { routeGateScript, themeBootstrapScript } from './theme-mode';

/** 2026-12-13 12:00 UTC, in ms; hints below are in epoch seconds, as the API writes them. */
const NOW = 1_797_163_200_000;
const NOW_S = NOW / 1000;

/** Every state the `gymos_hint` cookie can be in (ADR-0029 Z3, Z5), and whether it is a live session. */
const HINTS: { name: string; cookie: string; live: boolean }[] = [
  { name: 'live', cookie: `gymos_hint=${NOW_S + 900}.${NOW_S + 86_400}`, live: true },
  {
    name: 'access expired, session live',
    cookie: `gymos_hint=${NOW_S - 60}.${NOW_S + 86_400}`,
    live: true,
  },
  { name: 'session expired', cookie: `gymos_hint=${NOW_S - 900}.${NOW_S - 1}`, live: false },
  { name: 'session ends this second', cookie: `gymos_hint=${NOW_S}.${NOW_S}`, live: false },
  { name: 'signed-out', cookie: 'gymos_hint=signed-out', live: false },
  { name: 'missing', cookie: '', live: false },
  {
    name: 'other cookies only',
    cookie: 'gymos_refresh=x; gymos.themePreference=dark',
    live: false,
  },
  { name: 'malformed: one number', cookie: 'gymos_hint=1797163200', live: false },
  { name: 'malformed: three numbers', cookie: `gymos_hint=1.${NOW_S + 60}.3`, live: false },
  { name: 'malformed: letters', cookie: 'gymos_hint=a.b', live: false },
  { name: 'malformed: negative', cookie: `gymos_hint=-1.${NOW_S + 60}`, live: false },
  { name: 'malformed: empty', cookie: 'gymos_hint=', live: false },
  { name: 'malformed: signed-out-x', cookie: 'gymos_hint=signed-out-x', live: false },
  { name: 'another cookie named like it', cookie: `xgymos_hint=1.${NOW_S + 60}`, live: false },
];

const PUBLIC = ['/login', '/signup', '/forgot-password', '/login/x'];
const APP = ['/', '/clients', '/clients/abc', '/notifications', '/settings', '/tools', '/nope'];

/** Runs the gate against a stand-in page at `path`; returns where it sent the page (null: stayed) and whether it hid it. */
const gate = (path: string, cookie: string, nodeEnv = 'production') => {
  const sent: string[] = [];
  const root = { style: {} as Record<string, string> };
  const document = { cookie, documentElement: root };
  const location = { pathname: path, replace: (to: string) => sent.push(to) };
  class FixedDate extends Date {
    static override now = () => NOW;
  }
  runInNewContext(routeGateScript(nodeEnv), { document, location, Date: FixedDate });
  expect(sent.length).toBeLessThanOrEqual(1);
  return { to: sent[0] ?? null, hidden: root.style.visibility === 'hidden' };
};

describe('the route gate in the head script (ADR-0028 W2)', () => {
  describe.each(HINTS)('hint $name', ({ cookie, live }) => {
    it.each(APP)(`app route %s ${live ? 'stays' : 'goes to /login'}`, (path) => {
      expect(gate(path, cookie)).toEqual(
        live ? { to: null, hidden: false } : { to: '/login', hidden: true },
      );
    });

    it.each(PUBLIC)(`public route %s ${live ? 'goes to /' : 'stays'}`, (path) => {
      expect(gate(path, cookie)).toEqual(
        live ? { to: '/', hidden: true } : { to: null, hidden: false },
      );
    });

    // Where the gate sends a page, the gate leaves it there: /login and / never bounce between each other.
    it('never loops', () => {
      for (const start of [...APP, ...PUBLIC]) {
        const first = gate(start, cookie).to;
        if (first !== null) expect(gate(first, cookie).to).toBeNull();
      }
    });
  });

  it('reads the hint from among other cookies', () => {
    expect(gate('/login', `a=1; gymos_hint=1.${NOW_S + 60}; b=2`).to).toBe('/');
    expect(gate('/', `a=1;gymos_hint=signed-out`).to).toBe('/login');
  });

  it("lets a signed-out visitor open Today's dev fixture page in development only", () => {
    expect(gate('/dev/today', '', 'development').to).toBeNull();
    expect(gate('/dev/today', '', 'production').to).toBe('/login');
    expect(gate('/dev/today', '', 'test').to).toBe('/login');
    expect(gate('/dev/today/x', '', 'development').to).toBe('/login');
    expect(gate('/dev/calendar', '', 'development').to).toBeNull();
    expect(gate('/dev/calendar', '', 'production').to).toBe('/login');
    expect(gate('/dev', '', 'development').to).toBe('/login');
  });

  it('runs after the theme step, inside the one head script', () => {
    const script = themeBootstrapScript();
    expect(script.endsWith(routeGateScript())).toBe(true);
    expect(script.indexOf('gymos.themePreference')).toBeLessThan(script.indexOf('gymos_hint'));
  });
});
