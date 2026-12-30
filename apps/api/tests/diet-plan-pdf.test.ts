import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import type { DietPlanPdfData } from '@gymos/modules/nutrition';
import { renderDietPlanPdf } from '../src/diet-plan-pdf';

const NOTE = 'You can have green tea or black coffee without sugar anytime.';
const HYDRATION = 'Drink at least 3 litres of water every day. It helps with energy and recovery.';
const MEALS = ['Breakfast', 'Morning snack', 'Lunch', 'Afternoon snack', 'Dinner'];
const PAGE_HEIGHT = 841.89;
const FOOT_RULE = PAGE_HEIGHT - 794.14;
const BODY_END = PAGE_HEIGHT - 779.89;
const COLUMN = 499.28 / 2;

type Piece = { x: number; y: number; font: string; size: number; text: string };

const piecesOf = (pdf: Buffer): Piece[][] => {
  const raw = pdf.toString('latin1');
  const streams = [...raw.matchAll(/stream\n([\s\S]*?)\nendstream/g)]
    .map(([, body = '']) => Buffer.from(body, 'latin1'))
    .filter((body) => body[0] === 0x78)
    .map((body) => inflateSync(body).toString('latin1'));
  const cmap = streams.find((stream) => stream.includes('beginbfrange')) ?? '';
  const glyphs = [
    ...(/<0000> <[0-9a-f]+> \[([^\]]*)\]/.exec(cmap)?.[1] ?? '').matchAll(/<(\w+)>/g),
  ];
  const characters = glyphs.map(([, code = '']) => String.fromCodePoint(parseInt(code, 16)));
  const fonts = new Map(
    [...raw.matchAll(/^\/(F\d+) (\d+) 0 R$/gm)].map(([, name = '', id = '']) => {
      const object = new RegExp(`^${id} 0 obj\\n([\\s\\S]*?)endobj`, 'm').exec(raw)?.[1] ?? '';
      return [name, /\/BaseFont \/(\S+)/.exec(object)?.[1] ?? ''] as const;
    }),
  );
  const cp1252 = new TextDecoder('windows-1252');
  const decode = (hex: string, font: string) =>
    font.includes('+')
      ? (hex.match(/.{4}/g) ?? []).map((glyph) => characters[parseInt(glyph, 16)]).join('')
      : cp1252.decode(Buffer.from(hex, 'hex'));
  return streams
    .filter((stream) => stream.includes('BT'))
    .map((stream) =>
      [...stream.matchAll(/1 0 0 1 (\S+) (\S+) Tm\n\/(F\d+) (\S+) Tf\n\[([^\]]*)\] TJ/g)].map(
        ([, x = '', y = '', name = '', size = '', runs = '']) => {
          const font = fonts.get(name) ?? '';
          return {
            x: Number(x),
            y: Number(y),
            font,
            size: Number(size),
            text: [...runs.matchAll(/<([0-9a-f]*)>/g)]
              .map(([, hex = '']) => decode(hex, font))
              .join(''),
          };
        },
      ),
    );
};

const pagesOf = async (data: Partial<DietPlanPdfData>): Promise<Piece[][]> =>
  piecesOf(
    await renderDietPlanPdf({
      clientName: 'Sami',
      coachName: 'Coach Demo',
      meals: [],
      notes: [NOTE],
      ...data,
    }),
  );

const plan = (foods: number, options = 3): DietPlanPdfData['meals'] =>
  MEALS.map((name, meal) => ({
    name,
    options: Array.from({ length: options }, (_, option) => ({
      title: options > 1 ? `Option ${option + 1}` : '',
      items: Array.from({ length: foods }, (_, food) => ({
        amount: `${meal}.${option}.${food}`,
        food: 'Oats',
      })),
    })),
  }));

const textsOf = (pieces: Piece[]) => pieces.map((piece) => piece.text);
const amountsOf = (pieces: Piece[]) =>
  textsOf(pieces).filter((text) => /^\d+\.\d+\.\d+$/.test(text));
const bodyOf = (page: Piece[]) => page.filter((piece) => piece.y > FOOT_RULE);
const pageWith = (pages: Piece[][], text: string) =>
  pages.findIndex((page) => textsOf(page).includes(text));
const expected = (meals: DietPlanPdfData['meals']) =>
  meals.flatMap((meal) => meal.options.flatMap((o) => o.items.map((item) => item.amount))).sort();
const nothingUnderTheBody = (pages: Piece[][]) => {
  for (const page of pages) {
    const under = page.filter((piece) => piece.y < BODY_END);
    expect(under.map((piece) => piece.text)).toEqual(['Coach Demo', expect.stringMatching(/\//)]);
  }
};

describe('the plan PDF in its layout', () => {
  it('has the head on page 1, the plan and client on page 2, and page numbers on every page', async () => {
    const pages = await pagesOf({ planName: 'Week 12 cut', meals: plan(5, 2) });
    const [first = []] = pages;
    expect(pages.length).toBeGreaterThan(1);
    expect(textsOf(first).slice(0, 3)).toEqual(['Sami — Diet Plan', 'Week 12 cut', 'Coach Demo']);
    expect(first[0]?.size).toBe(20);
    expect(first[0]?.font).toContain('Archivo');
    expect(first.find((piece) => piece.text === 'Breakfast')?.font).toContain('Archivo');
    pages.forEach((page, i) => {
      const running = i === 0 ? [] : ['Sami — Diet Plan', 'Week 12 cut'];
      expect(textsOf(page).slice(-2 - running.length)).toEqual([
        ...running,
        'Coach Demo',
        `${i + 1} / ${pages.length}`,
      ]);
    });
  });

  it('writes the amount in bold, then the food, with the options side by side', async () => {
    const [page = []] = await pagesOf({
      meals: [
        {
          name: 'Breakfast',
          options: [
            { title: 'Option 1', items: [{ amount: '½ cup', food: 'Oats (dry)' }] },
            { title: 'Option 2', items: [{ amount: '2', food: 'Eggs' }] },
          ],
        },
      ],
    });
    const at = (text: string) => page.find((piece) => piece.text === text);
    expect(at('½ cup')).toMatchObject({ x: 48, font: 'Helvetica-Bold' });
    expect(at(' Oats (dry)')).toMatchObject({ y: at('½ cup')?.y, font: 'Helvetica' });
    expect(at('Option 2')?.y).toBe(at('Option 1')?.y);
    expect(at('Option 2')?.x).toBeCloseTo(48 + COLUMN + 10.5, 2);
    expect(at('2')?.x).toBeCloseTo(48 + COLUMN + 10.5, 2);
  });

  it('starts a wrapped food line at the left of its column', async () => {
    const food = 'Chicken karahi with tomatoes and green chillies '.repeat(3).trim();
    const items = [{ amount: '110 g', food }];
    const [page = []] = await pagesOf({
      meals: [
        {
          name: 'Lunch',
          options: [
            { title: 'Option 1', items },
            { title: 'Option 2', items },
          ],
        },
      ],
    });
    const columnLeft = 48 + COLUMN + 10.5;
    const column = page.filter((piece) => piece.size === 11 && Math.abs(piece.x - columnLeft) < 1);
    expect(column.length).toBeGreaterThan(2);
    expect(column.map((piece) => piece.text).join('')).toContain('110 g');
  });

  it('says so where a meal or an option holds no food', async () => {
    const [page = []] = await pagesOf({
      meals: [
        { name: 'Lunch', options: [] },
        {
          name: 'Snack',
          options: [
            { title: 'Option 1', items: [{ amount: '1', food: 'Banana' }] },
            { title: 'Option 2', items: [] },
          ],
        },
      ],
    });
    expect(textsOf(page).filter((text) => text === 'No foods yet.')).toHaveLength(2);
    expect(textsOf(page).indexOf('No foods yet.')).toBeLessThan(textsOf(page).indexOf('Snack'));
  });

  it('keeps a meal and the note box whole, and prints every food once', async () => {
    for (let foods = 1; foods <= 14; foods += 1) {
      for (const options of [1, 2, 3]) {
        const meals = plan(foods, options);
        const pages = await pagesOf({ meals });
        const where = `${foods} foods, ${options} options`;
        expect(amountsOf(pages.flat()).sort(), where).toEqual(expected(meals));
        meals.forEach((meal, m) => {
          const page = pages[pageWith(pages, meal.name)] ?? [];
          expect(
            amountsOf(page).filter((amount) => amount.startsWith(`${m}.`)),
            `${where}, ${meal.name}`,
          ).toHaveLength(foods * options);
        });
        expect(pageWith(pages, 'Note:'), where).toBe(pageWith(pages, HYDRATION));
        nothingUnderTheBody(pages);
      }
    }
  });

  it('runs a meal taller than a page on to the next, and ends with nothing but the note box', async () => {
    const meals = plan(80, 1).slice(0, 1);
    const pages = await pagesOf({ meals });
    expect(pages.length).toBeGreaterThan(2);
    expect(amountsOf(pages.flat()).sort()).toEqual(expected(meals));
    nothingUnderTheBody(pages);
    const last = bodyOf(pages.at(-1) ?? []);
    expect(textsOf(last)).toContain(HYDRATION);
    expect(textsOf(last)).not.toContain('Coach Demo');
  });

  it('prints every food of the largest plan the screen can send back (1050 foods)', async () => {
    const meals = plan(70);
    const pages = await pagesOf({ meals });
    expect(amountsOf(pages.flat()).sort()).toEqual(expected(meals));
    nothingUnderTheBody(pages);
  });

  it('cuts a running head too long for its line, and keeps the plan name whole', async () => {
    const pages = await pagesOf({
      clientName: 'Abdul'.repeat(30),
      planName: 'Ramadan plan, second half, after the check-in',
      meals: plan(5),
    });
    const head = textsOf(pages[1] ?? []).slice(-4, -2);
    expect(head[0]).toMatch(/^Abdul.*…$/);
    expect(head[1]).toBe('Ramadan plan, second half, after the check-in');
  });

  it('still renders a name the fonts have no letters for', async () => {
    const pages = await pagesOf({ clientName: 'سمیع', meals: plan(1) });
    expect(amountsOf(pages.flat())).toHaveLength(15);
  });
});
