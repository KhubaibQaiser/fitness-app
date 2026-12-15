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

  it('leaves no other effect-set mount flag in the app, except the places reported open', () => {
    const open = ['features/client-page/use-client-page.ts'];
    const found = sources('').filter((rel) => FLAG_EFFECT.test(read(rel)));
    expect(found).toEqual(open);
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
