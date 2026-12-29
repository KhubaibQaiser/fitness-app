import { inflateSync } from 'node:zlib';
import PDFDocument from 'pdfkit';
import { describe, expect, it } from 'vitest';
import type { DietPlanPdfData } from '@gymos/modules/nutrition';
import { renderDietPlanPdf } from '../src/diet-plan-pdf';

const NOTE = 'You can have green tea or black coffee without sugar anytime.';
const HYDRATION = 'Drink at least 3 litres of water every day. It helps with energy and recovery.';
const MEALS = ['Breakfast', 'Morning snack', 'Lunch', 'Afternoon snack', 'Dinner'];

type Line = { x: number; y: number; text: string };

const BOTTOM_MARGIN = 0.55 * 72;

const pagesOf = async (data: Partial<DietPlanPdfData>): Promise<Line[][]> => {
  const pdf = await renderDietPlanPdf({
    clientName: 'Sami',
    coachName: 'Coach Demo',
    meals: [],
    notes: [NOTE],
    ...data,
  });
  const cp1252 = new TextDecoder('windows-1252');
  return [...pdf.toString('latin1').matchAll(/stream\n([\s\S]*?)\nendstream/g)]
    .map(([, body = '']) => inflateSync(Buffer.from(body, 'latin1')).toString('latin1'))
    .filter((content) => content.includes('BT'))
    .map((content) =>
      [...content.matchAll(/1 0 0 1 (\S+) (\S+) Tm[\s\S]*?\[([^\]]*)\] TJ/g)].map(
        ([, x = '', y = '', runs = '']) => ({
          x: Number(x),
          y: Number(y),
          text: [...runs.matchAll(/<([0-9a-f]*)>/g)]
            .map(([, hex = '']) => cp1252.decode(Buffer.from(hex, 'hex')))
            .join(''),
        }),
      ),
    );
};

const plan = (foods: number, options = 3): DietPlanPdfData['meals'] =>
  MEALS.map((name, meal) => ({
    name,
    options: Array.from({ length: options }, (_, option) => ({
      title: `Option ${option + 1}`,
      items: Array.from({ length: foods }, (_, food) => `${meal}-${option}-${food} g Oats`),
    })),
  }));

const textsOf = (pages: Line[][]) => pages.flat().map((line) => line.text);
const offPage = (pages: Line[][]) => pages.flat().filter((line) => line.y < BOTTOM_MARGIN);
const foodLines = (meals: DietPlanPdfData['meals']) =>
  meals.flatMap((meal) => meal.options.flatMap((o) => o.items.map((item) => `•  ${item}`)));

describe('the plan PDF over several pages', () => {
  it('prints every food, the note, the water advice and the footer of 5 meals with 3 options', async () => {
    const meals = plan(3);
    const pages = await pagesOf({ meals });
    const texts = textsOf(pages);
    expect(offPage(pages)).toEqual([]);
    expect(texts.filter((text) => text.endsWith(' g Oats'))).toEqual(foodLines(meals));
    expect(texts.slice(-4)).toEqual([`•  ${NOTE}`, 'Hydration Note', HYDRATION, 'Coach Demo']);
    expect(pages).toHaveLength(2);
  });

  it('prints every food of the largest plan the screen can send back (1050 foods)', async () => {
    const meals = plan(70);
    const pages = await pagesOf({ meals });
    expect(textsOf(pages).filter((text) => text.endsWith(' g Oats'))).toHaveLength(1050);
    expect(offPage(pages)).toEqual([]);
    expect(textsOf(pages).at(-1)).toBe('Coach Demo');
  });

  it('never leaves a heading alone at the foot of a page', async () => {
    const heading =
      /^(Breakfast|Morning snack|Lunch|Afternoon snack|Dinner|Option \d|Note:|Hydration Note)$/;
    for (let foods = 1; foods <= 14; foods += 1) {
      for (const options of [1, 2, 3]) {
        const pages = await pagesOf({ meals: plan(foods, options) });
        const feet = pages.map((page) => page.at(-1)?.text ?? '');
        expect(
          feet.filter((text) => heading.test(text)),
          `${foods} foods, ${options} options`,
        ).toEqual([]);
      }
    }
  });

  it('starts a wrapped food line under the text, not under the bullet', async () => {
    const item = `110 g ${'Chicken karahi with tomatoes and green chillies '.repeat(4)}`.trim();
    const [page = []] = await pagesOf({
      meals: [{ name: 'Breakfast', options: [{ title: '', items: [item] }] }],
    });
    const first = page.findIndex((line) => line.text.startsWith('•  110 g'));
    const [bulletLine, wrapped] = page.slice(first);
    const measure = new PDFDocument().font('Helvetica').fontSize(10);
    expect(wrapped?.x).toBeCloseTo((bulletLine?.x ?? NaN) + measure.widthOfString('•  '), 2);
  });
});
