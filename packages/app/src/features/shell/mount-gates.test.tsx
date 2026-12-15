import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { useInBrowser } from '../../components/use-in-browser';

const src = fileURLToPath(new URL('../../', import.meta.url));
const read = (rel: string) => readFileSync(`${src}${rel}`, 'utf8');

// The screens whose "draw after the first client frame" gate reads `useInBrowser`, so a client navigation draws on its
// first commit (ADR-0028 follow-up). Each hook names the gate `mounted` and sets no flag in an effect.
const GATED = [
  'features/check-in-deck/use-check-in-screen.ts',
  'features/today-deck/use-today-screen.ts',
  'features/inbox/use-inbox-screen.ts',
  'features/tools-deck/use-tools-screen.ts',
  'features/account/use-account-screen.ts',
  'features/not-found/use-not-found-screen.ts',
  'features/shell/use-shell-ready.ts',
];

// An effect that only flips a flag on mount: `useEffect(() => setX(true), [])`.
const FLAG_EFFECT = /useEffect\(\(\) => set\w+\(true\), \[\]\)/;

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
    expect(screen).toContain('useInBrowser() ?');
    expect(hook).not.toMatch(/\[mounted|setMounted|setToday|setLastCounts|\bmounted &&/);
    expect(hook).toMatch(/\(\) =>\s*clientsCountsRead\(/);
    expect(hook).toContain('clientsAddressRead(window.location.hash)');
  });

  it('reads the client page `hydrated` from useInBrowser', () => {
    const code = read('features/client-page/use-client-page.ts');
    expect(code).toContain('const hydrated = useInBrowser();');
    expect(code).not.toContain('setHydrated');
  });

  it('leaves no effect-set mount flag anywhere in the app', () => {
    const found = sources('').filter(
      (rel) => FLAG_EFFECT.test(read(rel)) || /\bsetMounted\(/.test(read(rel)),
    );
    expect(found).toEqual([]);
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
