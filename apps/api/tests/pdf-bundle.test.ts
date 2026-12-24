import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bundleForNode } from '../scripts/bundle.mjs';

const SIGNATURE = `data:image/png;base64,${readFileSync(path.join(import.meta.dirname, 'signature-drawn.txt'), 'utf8')}`;
const RENDER_TIMEOUT_MS = 10_000;

const src = path.resolve(import.meta.dirname, '../src');
let dir: string;

const renderInNode = async (file: string, renderer: string, data: object): Promise<string> => {
  const outfile = path.join(dir, file, 'index.mjs');
  await bundleForNode(path.join(src, `${file}.ts`), outfile);
  const script = `
    const bundle = await import(${JSON.stringify(pathToFileURL(outfile).href)});
    process.stdout.write(await bundle.${renderer}(${JSON.stringify(data)}));
  `;
  return execFileSync('node', ['--input-type=module', '--eval', script], {
    encoding: 'latin1',
    timeout: RENDER_TIMEOUT_MS,
  });
};

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'pdf-bundle-'));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('the PDFs, rendered by plain Node from a deployed-style bundle', () => {
  it('finishes a signed intake, with the signature in it', async () => {
    const pdf = await renderInNode('credentials-pdf', 'renderCredentialsPdf', {
      client: {
        name: 'Test client',
        intake: { signedAt: '2026-12-24T09:00:00Z', signaturePngBase64: SIGNATURE },
      },
      latestVitals: null,
      latestWeightKg: 80,
      goal: null,
    });
    expect(pdf).toMatch(/^%PDF-/);
    expect(pdf).toMatch(/\/Subtype \/Image[\s\S]*\/Width 320\s+\/Height 180/);
    expect(pdf.trimEnd()).toMatch(/%%EOF$/);
  }, 20_000);

  it('finishes a meal plan', async () => {
    const pdf = await renderInNode('diet-plan-pdf', 'renderDietPlanPdf', {
      clientName: 'Test client',
      coachName: 'Test coach',
      meals: [{ name: 'Breakfast', options: [{ title: '', items: ['80 g Oats'] }] }],
    });
    expect(pdf).toMatch(/^%PDF-/);
    expect(pdf.trimEnd()).toMatch(/%%EOF$/);
  }, 20_000);
});
