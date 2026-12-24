import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bundleForNode } from '../scripts/bundle.mjs';

const SIGNATURE =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const FORM = {
  details: {
    studio: 'Test studio',
    name: 'Test client',
    sex: 'F',
    dob: '1994-03-14',
    phone: null,
    email: null,
    heightCm: 165,
    activityLevel: 1.55,
    medicalFlags: null,
    weightKg: 80,
    measurements: {},
    goal: null,
    restrictions: [],
  },
  consentText: 'Test consent.',
  signaturePngBase64: SIGNATURE,
  signedOn: '1 Aug 2026, 15:00',
  detailsAsOf: null,
};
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
    const pdf = await renderInNode('credentials-pdf', 'renderCredentialsPdf', FORM);
    expect(pdf).toMatch(/^%PDF-/);
    expect(pdf).toContain('/Subtype /Image');
    expect(pdf.trimEnd()).toMatch(/%%EOF$/);
  }, 20_000);

  it('says so when the saved signature picture is damaged, and still finishes', async () => {
    const damaged = Buffer.from(SIGNATURE.slice(SIGNATURE.indexOf(',') + 1), 'base64');
    damaged.fill(0, 41, 49);
    const pdf = await renderInNode('credentials-pdf', 'renderCredentialsPdf', {
      ...FORM,
      signaturePngBase64: damaged.toString('base64'),
    });
    expect(pdf).not.toContain('/Subtype /Image');
    expect(pdf.trimEnd()).toMatch(/%%EOF$/);
  }, 20_000);

  it('runs on to a second page when the answers are long, and stays on one when they are not', async () => {
    const pages = (pdf: string) => pdf.match(/\/Type \/Page\b/g)?.length;
    const long = { conditions: Array.from({ length: 90 }, (_, n) => `Long condition ${n}`) };
    const render = (details: object) =>
      renderInNode('credentials-pdf', 'renderCredentialsPdf', {
        ...FORM,
        details: { ...FORM.details, ...details },
      });
    expect(pages(await render({}))).toBe(1);
    expect(pages(await render({ medicalFlags: long }))).toBe(2);
  }, 30_000);

  it('keeps the ink dark when one answer is longer than a page', async () => {
    const pdf = await renderInNode('credentials-pdf', 'renderCredentialsPdf', {
      ...FORM,
      details: { ...FORM.details, medicalFlags: { conditions: ['Long condition '.repeat(700)] } },
    });
    const pages = [...pdf.matchAll(/stream\n([\s\S]*?)\nendstream/g)]
      .map(([, body = '']) => Buffer.from(body, 'latin1'))
      .filter((body) => body[0] === 0x78)
      .map((body) => inflateSync(body).toString('latin1'))
      .filter((page) => page.includes('BT'));
    expect(pages.length).toBeGreaterThan(2);
    for (const page of pages) {
      const inks = [...page.matchAll(/^(\S+) \S+ \S+ scn$|^BT$/gm)].map((match) => match[1]);
      const firstText = inks.indexOf(undefined);
      expect(Number(inks[firstText - 1])).toBeLessThan(0.5);
    }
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
