import { readFileSync } from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import type { DietPlanPdfData, DietPlanPdfMeal } from '@gymos/modules/nutrition';

/** Locked template palette — do not invent new colors. */
const PRIMARY = '#1a365d';
const DARK = '#1a202c';
const GREEN = '#276749';
const SOFT_GRAY = '#4a5568';

const DEFAULT_MOTIVATION =
  'You already took the first step by starting. Keep going. Every meal is a chance to get stronger.';

const DEFAULT_HYDRATION =
  'Drink at least 3 litres of water every day. It helps with energy and recovery.';

const TITLE_FONT = readFileSync(path.join(import.meta.dirname, 'fonts', 'archivo-wdth112-700.ttf'));

const PAGE = { width: 595.28, height: 841.89 };
const LEFT = 48;
const WIDTH = 499.28;
const TOP_FIRST = 48;
const TOP_LATER = 68;
const BODY_END = 779.89;
const RUNNING_HEAD_TOP = 36;
const RUNNING_HEAD_RULE = 56.25;
const FOOT_RULE = 794.14;
const FOOT_TOP = 801.89;
const COLUMN_PAD = 10;
const COLUMN_RULE = 0.5;

const HELVETICA_BASELINE = 0.27;
const ARCHIVO_BASELINE = 0.28;

type PdfDoc = InstanceType<typeof PDFDocument>;

type Style = { font: string; size: number; line: number; color: string };

const TITLE: Style = { font: 'Title', size: 20, line: 26, color: PRIMARY };
const MEAL_NAME: Style = { font: 'Title', size: 14, line: 18, color: PRIMARY };
const PLAN_NAME: Style = { font: 'Helvetica-Bold', size: 14, line: 20, color: DARK };
const COACH: Style = { font: 'Helvetica', size: 12, line: 16, color: SOFT_GRAY };
const MOTIVATION: Style = { font: 'Helvetica-Oblique', size: 12, line: 17, color: DARK };
const OPTION_NAME: Style = { font: 'Helvetica-Bold', size: 10, line: 14, color: PRIMARY };
const AMOUNT: Style = { font: 'Helvetica-Bold', size: 11, line: 15, color: DARK };
const FOOD: Style = { ...AMOUNT, font: 'Helvetica' };
const NO_FOODS: Style = { ...AMOUNT, font: 'Helvetica-Oblique', color: SOFT_GRAY };
const NOTE_HEADING: Style = { font: 'Helvetica-Bold', size: 12, line: 16, color: DARK };
const WATER_HEADING: Style = { ...NOTE_HEADING, color: GREEN };
const PAGE_HEAD: Style = { font: 'Helvetica-Bold', size: 10, line: 12, color: PRIMARY };
const PAGE_EDGE: Style = { font: 'Helvetica', size: 10, line: 12, color: SOFT_GRAY };

const baselineOf = ({ font, size, line }: Style): number =>
  line / 2 + size * (font === 'Title' ? ARCHIVO_BASELINE : HELVETICA_BASELINE);

const textOptions = (doc: PdfDoc, style: Style, width: number) => {
  doc.font(style.font).fontSize(style.size).fillColor(style.color);
  return {
    width,
    baseline: 'alphabetic' as const,
    lineGap: style.line - doc.currentLineHeight(true),
  };
};

const write = (
  doc: PdfDoc,
  style: Style,
  text: string,
  x: number,
  y: number,
  width: number,
): number => {
  const options = textOptions(doc, style, width);
  doc.text(text, x, y + baselineOf(style), options);
  return doc.y - baselineOf(style);
};

const writeOneLine = (
  doc: PdfDoc,
  style: Style,
  text: string,
  y: number,
  width: number,
  align: 'left' | 'right' = 'left',
): void => {
  const options = textOptions(doc, style, width);
  doc.text(text, LEFT, y + baselineOf(style), {
    ...options,
    align,
    height: style.line,
    ellipsis: true,
  });
};

const rule = (doc: PdfDoc, y: number, thickness: number, color: string): void => {
  doc
    .moveTo(LEFT, y)
    .lineTo(LEFT + WIDTH, y)
    .lineWidth(thickness)
    .stroke(color);
};

const textOr = (text: string | undefined, otherwise: string): string => {
  const written = text?.trim() ?? '';
  return written === '' ? otherwise : written;
};

type Draw = (doc: PdfDoc, y: number) => number;

type Cell = { gap: number; height: number; draw: Draw };

type Column = { x: number; width: number; cells: Cell[] };

const columnsOf = (meal: DietPlanPdfMeal, measure: (draw: Draw) => number): Column[] => {
  const options = meal.options.length === 0 ? [{ title: '', items: [] }] : meal.options;
  const track = WIDTH / options.length;
  return options.map((option, i) => {
    const before = i === 0 ? 0 : COLUMN_PAD + COLUMN_RULE;
    const x = LEFT + i * track + before;
    const width = track - before - (i === options.length - 1 ? 0 : COLUMN_PAD);
    const cell = (gap: number, draw: Draw): Cell => ({ gap, height: measure(draw), draw });
    const title = option.title
      ? [cell(0, (doc, y) => write(doc, OPTION_NAME, option.title, x, y, width) + 4)]
      : [];
    const foods = option.items.map(({ amount, food }, n) =>
      cell(n === 0 ? 0 : 4, (doc, y) => {
        const bold = textOptions(doc, AMOUNT, width);
        doc.text(amount, x, y + baselineOf(AMOUNT), { ...bold, continued: true });
        const { lineGap } = textOptions(doc, FOOD, width);
        doc.text(` ${food}`, { lineGap });
        return doc.y - baselineOf(AMOUNT);
      }),
    );
    const none = cell(0, (doc, y) => write(doc, NO_FOODS, 'No foods yet.', x, y, width));
    return { x, width, cells: [...title, ...(foods.length === 0 ? [none] : foods)] };
  });
};

const columnHeight = ({ cells }: Column): number =>
  cells.reduce((sum, { gap, height }) => sum + gap + height, 0);

export const renderDietPlanPdf = (data: DietPlanPdfData): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const newDocument = (height: number) => {
      const doc = new PDFDocument({ size: [PAGE.width, height], margin: 0, bufferPages: true });
      doc.registerFont('Title', TITLE_FONT);
      return doc;
    };
    const doc = newDocument(PAGE.height);
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const scratch = newDocument(100_000);
    const measure = (draw: Draw): number => draw(scratch, 0);

    let top = TOP_FIRST;
    let y = TOP_FIRST;
    const newPage = () => {
      doc.addPage();
      top = TOP_LATER;
      y = TOP_LATER;
    };
    const place = (gap: number, height: number): number => {
      if (y > top && y + gap + height > BODY_END) newPage();
      return y === top ? y : y + gap;
    };

    const title = `${data.clientName} — Diet Plan`;
    const motivation = textOr(data.motivation, DEFAULT_MOTIVATION);
    const hydration = textOr(data.hydration, DEFAULT_HYDRATION);

    y = write(doc, TITLE, title, LEFT, y, WIDTH);
    if (data.planName) y = write(doc, PLAN_NAME, data.planName, LEFT, y + 2, WIDTH);
    y = write(doc, COACH, data.coachName, LEFT, y + 2, WIDTH) + 12;
    rule(doc, y + 0.5, 1, PRIMARY);
    y = write(doc, MOTIVATION, motivation, LEFT, y + 13, WIDTH);

    for (const meal of data.meals) {
      const heading: Draw = (target, at) => {
        const under = write(target, MEAL_NAME, meal.name, LEFT, at, WIDTH) + 5;
        rule(target, under + 0.5, 1, PRIMARY);
        return under + 1 + 8;
      };
      const columns = columnsOf(meal, measure);
      const headingHeight = measure(heading);
      const at = place(18, headingHeight + Math.max(...columns.map(columnHeight)));
      let from = heading(doc, at);
      for (;;) {
        const ends = columns.map(({ cells }) => {
          let end = from;
          for (let cell = cells[0]; cell; cell = cells[0]) {
            const start = end === from ? end : end + cell.gap;
            if (end > from && start + cell.height > BODY_END) break;
            end = cell.draw(doc, start);
            cells.shift();
          }
          return end;
        });
        y = Math.max(...ends);
        for (const { x } of columns.slice(1)) {
          const line = x - COLUMN_PAD - COLUMN_RULE / 2;
          doc.moveTo(line, from).lineTo(line, y).lineWidth(COLUMN_RULE).stroke(SOFT_GRAY);
        }
        if (columns.every(({ cells }) => cells.length === 0)) break;
        newPage();
        from = y;
      }
    }

    const notes = data.notes ?? [];
    const box: Draw = (target, at) => {
      const x = LEFT + 13;
      const width = WIDTH - 26;
      let end = at + 13;
      if (notes.length > 0) {
        end = write(target, NOTE_HEADING, 'Note:', x, end, width);
        for (const note of notes) end = write(target, FOOD, note, x, end + 2, width);
        end += 10;
      }
      end = write(target, WATER_HEADING, 'Hydration Note', x, end, width);
      end = write(target, FOOD, hydration, x, end + 2, width) + 13;
      target
        .roundedRect(LEFT + 0.5, at + 0.5, WIDTH - 1, end - at - 1, 5.5)
        .lineWidth(1)
        .stroke(SOFT_GRAY);
      return end;
    };
    y = box(doc, place(18, measure(box)));

    const { count } = doc.bufferedPageRange();
    for (let page = 0; page < count; page += 1) {
      doc.switchToPage(page);
      if (page > 0) {
        const planName = data.planName ?? '';
        doc.font(PAGE_EDGE.font).fontSize(PAGE_EDGE.size);
        const taken = planName ? doc.widthOfString(planName) + 12 : 0;
        writeOneLine(doc, PAGE_HEAD, title, RUNNING_HEAD_TOP, WIDTH - taken);
        if (planName) {
          writeOneLine(doc, PAGE_EDGE, planName, RUNNING_HEAD_TOP, WIDTH, 'right');
        }
        rule(doc, RUNNING_HEAD_RULE, 0.5, SOFT_GRAY);
      }
      const number = `${page + 1} / ${count}`;
      doc.font(PAGE_EDGE.font).fontSize(PAGE_EDGE.size);
      const room = WIDTH - doc.widthOfString(number) - 12;
      rule(doc, FOOT_RULE, 0.5, SOFT_GRAY);
      writeOneLine(doc, PAGE_EDGE, data.coachName, FOOT_TOP, room);
      writeOneLine(doc, PAGE_EDGE, number, FOOT_TOP, WIDTH, 'right');
    }

    doc.end();
  });

/** Filename like `Sami-Diet-Plan.pdf` from the title client_name. */
export const dietPlanFilename = (clientName: string): string => {
  const first = clientName.trim().split(/\s+/)[0] ?? 'Client';
  const safe = first
    .normalize('NFKD')
    .replace(/[^\w\-]+/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const titled = safe.length > 0 ? safe.charAt(0).toUpperCase() + safe.slice(1) : 'Client';
  return `${titled}-Diet-Plan.pdf`;
};
