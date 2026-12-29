import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { useInBrowser } from '../../components/use-in-browser';

const src = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel: string) => readFileSync(`${src}${rel}`, 'utf8');

// The screens whose draw gate (after hydration on a hard load, the first commit of a client navigation) reads `useInBrowser`, so a client navigation draws on its
// first commit (ADR-0028 follow-up). Each hook names the gate `mounted` and sets no flag in an effect.
const GATED = [
  'features/check-in-deck/use-check-in-screen.ts',
  'features/today-deck/use-today-screen.ts',
  'features/tools-deck/use-tools-screen.ts',
  'features/account/use-account-screen.ts',
  'features/not-found/use-not-found-screen.ts',
  'features/meal-instructions-deck/meal-instructions-screen.tsx',
  'features/shell/use-shell-ready.ts',
];

// An effect that sets a flag to true, or an object, on mount, plain or braced, with other statements before or after it: no `if`
// guard before the set, no other effect in between, and `[]` as its deps.
// The scan skips effects with an `if` in the body, bodies over 300 characters, and files outside `packages/app/src`.
const BODY = '(?:(?!use(?:Layout)?Effect|if \\()[^])';
const FLAG_EFFECT = new RegExp(
  `use(?:Layout)?Effect\\(\\s*(?:\\(\\)\\s*=>\\s*\\{?|function\\s+\\w+\\(\\)\\s*\\{)${BODY}{0,300}?set\\w+\\((?:true|\\{)${BODY}{0,300}?\\},?\\s*\\[\\],?\\s*\\)|useEffect\\(\\(\\) => set\\w+\\((?:true|\\{)[^;]{0,200}\\), \\[\\]\\)`,
);

// Effects the scan finds that are not mount gates, each with the reason.
const NOT_GATES: Record<string, string> = {
  'features/intake-deck/use-intake-screen.ts':
    'tells the dock-hold store the intake is open, so the phone dock steps away (a store call, not a gate)',
  'features/handoff/use-handoff-gate.ts':
    'tells the hand-off store the route mounted (a store call, not state that gates a draw)',
  'features/today-deck/use-today-handoff-face.ts':
    'a timer: the hand-off face draws at a set time after sign-in',
  'features/today-deck/use-token-row.ts':
    'rAF timing: scroll animates only after the first frame settled',
};

const sources = (dir: string): string[] =>
  readdirSync(`${src}${dir}`).flatMap((name) => {
    const rel = `${dir}${name}`;
    if (statSync(`${src}${rel}`).isDirectory()) return sources(`${rel}/`);
    return /\.(ts|tsx)$/.test(name) && !name.includes('.test.') ? [rel] : [];
  });

describe('mount gates (no two-pass `mounted` flag)', () => {
  it.each(GATED)('%s reads the gate from useInBrowser and sets no flag in an effect', (rel) => {
    const code = read(rel);
    expect(code).toContain('const mounted = useInBrowser();');
    expect(code).not.toMatch(FLAG_EFFECT);
    expect(code).not.toContain('setMounted');
  });

  it('gates Clients on useInBrowser and reads its address, day and counts as first state', () => {
    const screen = read('features/clients/clients-screen.tsx');
    const hook = read('features/clients/use-clients-screen.ts');
    expect(screen).toContain('{inBrowser ? <ClientsScreenBrowser');
    expect(hook).not.toMatch(/\[mounted|setMounted|setToday|setLastCounts|\bmounted &&/);
    expect(hook).toMatch(/\(\) =>\s*clientsCountsRead\(/);
    expect(hook).toContain(
      'useAddressParams(CLIENTS_ADDRESS, clientsEntryState, clientsKeepsChoices)',
    );
  });

  it('gates Inbox on useInBrowser, so its address is read only in the browser', () => {
    expect(read('features/inbox/inbox-screen.tsx')).toContain('{inBrowser ? <InboxScreenBrowser');
    expect(read('features/inbox/use-inbox-screen.ts')).toContain('useAddressParams(INBOX_ADDRESS)');
  });

  it('reads the client page `hydrated` from useInBrowser', () => {
    const code = read('features/client-page/use-client-page.ts');
    expect(code).toContain('const hydrated = useInBrowser();');
    expect(code).not.toContain('setHydrated');
  });

  it('leaves no effect-set mount flag anywhere in the app, except the listed non-gates', () => {
    const found = sources('').filter(
      (rel) => FLAG_EFFECT.test(read(rel)) || /\bsetMounted\(/.test(read(rel)),
    );
    expect(found).toEqual(Object.keys(NOT_GATES).sort());
  });

  it.each([
    ['plain', 'useEffect(() => setMounted(true), []);'],
    ['braced', 'useEffect(() => {\n  setMounted(true);\n}, []);'],
    ['plain, an object', 'useEffect(() => setBounds({ max: today(), min: past() }), []);'],
    ['braced, an object', 'useEffect(() => {\n  setBounds({ max: today() });\n}, []);'],
    ['multi-statement', 'useLayoutEffect(() => {\n  setToday(day());\n  setReady(true);\n}, []);'],
    ['named', 'useEffect(function markReady() {\n  setReady(true);\n}, []);'],
    [
      'named, multiline',
      'useLayoutEffect(\n  function markReady() { setReady(true); },\n  [],\n);',
    ],
  ])('the scan catches a %s effect flag', (_name, code) => {
    expect(FLAG_EFFECT.test(code)).toBe(true);
  });

  it('draws nothing gated on the server: the server snapshot is false, as before', () => {
    const seen: boolean[] = [];
    const Probe = () => {
      seen.push(useInBrowser());
      return null;
    };
    renderToString(<Probe />);
    expect(seen).toEqual([false]);
  });
});
