import PDFDocument from 'pdfkit';
import type { DietPlanPdfData, DietPlanPdfOption } from '@gymos/modules/nutrition';

/** Locked template palette — do not invent new colors. */
const PRIMARY = '#1a365d';
const ACCENT = '#2b6cb0';
const DARK = '#1a202c';
const GREEN = '#276749';
const SOFT_GRAY = '#4a5568';

const DEFAULT_MOTIVATION =
  'You already took the first step by starting. Keep going. Every meal is a chance to get stronger.';

const DEFAULT_HYDRATION =
  'Drink at least 3 litres of water every day. It helps with energy and recovery.';

const IN = 72;
const MARGIN = {
  left: 0.7 * IN,
  right: 0.7 * IN,
  top: 0.55 * IN,
  bottom: 0.55 * IN,
} as const;

type PdfDoc = InstanceType<typeof PDFDocument>;

/**
 * ReportLab-equivalent spacer: consecutive spaceAfter + spaceBefore collapse
 * to max(after, before), matching flowable packing in the locked template.
 */
type Spacer = {
  lastAfter: number;
  before: (pt: number) => void;
  after: (pt: number) => void;
};

const createSpacer = (doc: PdfDoc): Spacer => {
  const spacer: Spacer = {
    lastAfter: 0,
    before: (pt: number) => {
      const gap = Math.max(spacer.lastAfter, pt);
      doc.y += gap;
      spacer.lastAfter = 0;
    },
    after: (pt: number) => {
      spacer.lastAfter = pt;
    },
  };
  return spacer;
};

/**
 * Pixel-locked diet-plan PDF. Spacing values are ReportLab-equivalent points
 * (spaceBefore / spaceAfter / leading). coach_name and client_name are rendered
 * exactly as provided — never hardcoded.
 */
export const renderDietPlanPdf = (data: DietPlanPdfData): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: {
        top: MARGIN.top,
        bottom: MARGIN.bottom,
        left: MARGIN.left,
        right: MARGIN.right,
      },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = MARGIN.left;
    const width = doc.page.width - MARGIN.left - MARGIN.right;
    const coachName = data.coachName;
    const clientName = data.clientName;
    const motivation =
      data.motivation !== undefined && data.motivation.trim() !== ''
        ? data.motivation.trim()
        : DEFAULT_MOTIVATION;
    const sp = createSpacer(doc);

    // 1. Client Title — spaceBefore 2, spaceAfter 3, leading 22
    sp.before(2);
    writeLine(doc, `${clientName} — Diet Plan`, {
      font: 'Helvetica-Bold',
      size: 18,
      color: PRIMARY,
      width,
      align: 'center',
      leading: 22,
      x: left,
    });
    sp.after(3);

    // 2. Coach Name — spaceBefore 1, spaceAfter 10
    sp.before(1);
    writeLine(doc, coachName, {
      font: 'Helvetica',
      size: 10,
      color: ACCENT,
      width,
      align: 'center',
      leading: 12,
      x: left,
    });
    sp.after(10);

    // 3. Motivation — spaceBefore 2, spaceAfter 14, leading 15
    sp.before(2);
    writeLine(doc, motivation, {
      font: 'Helvetica-Oblique',
      size: 11,
      color: DARK,
      width,
      align: 'center',
      leading: 15,
      x: left,
    });
    sp.after(14);

    // 4–6. Every meal, with every one of its options
    for (const meal of data.meals) {
      writeOptionSection(doc, sp, meal.name, meal.options, left, width);
    }

    // 7. Note (optional)
    const notes = data.notes ?? [];
    if (notes.length > 0) {
      const noteHeading: Line = {
        text: 'Note:',
        before: 8,
        style: {
          font: 'Helvetica-Bold',
          size: 10,
          color: DARK,
          width,
          align: 'left',
          leading: 12,
          x: left,
        },
      };
      keepTogether(doc, [
        noteHeading,
        ...notes.slice(0, 1).map((n) => bullet(doc, n, left, width)),
      ]);
      sp.before(noteHeading.before);
      writeLine(doc, noteHeading.text, noteHeading.style);
      sp.after(0);
      for (const note of notes) {
        writeBulletItem(doc, sp, note, left, width);
      }
    }

    // 8. Hydration Note — title spaceBefore 16, spaceAfter 4; body leading 13.5
    const hydrationHeading: Line = {
      text: 'Hydration Note',
      before: 16,
      style: {
        font: 'Helvetica-Bold',
        size: 10.5,
        color: GREEN,
        width,
        align: 'center',
        leading: 13,
        x: left,
      },
    };
    const hydration: Line = {
      text:
        data.hydration !== undefined && data.hydration.trim() !== ''
          ? data.hydration.trim()
          : DEFAULT_HYDRATION,
      before: 0,
      style: {
        font: 'Helvetica',
        size: 10,
        color: DARK,
        width,
        align: 'center',
        leading: 13.5,
        x: left,
      },
    };
    keepTogether(doc, [hydrationHeading, hydration]);
    sp.before(hydrationHeading.before);
    writeLine(doc, hydrationHeading.text, hydrationHeading.style);
    sp.after(4);
    writeLine(doc, hydration.text, hydration.style);
    sp.after(0);

    // 9. Footer — spaceBefore 14
    sp.before(14);
    writeLine(doc, coachName, {
      font: 'Helvetica',
      size: 9,
      color: SOFT_GRAY,
      width,
      align: 'center',
      leading: 11,
      x: left,
    });

    doc.end();
  });

const writeOptionSection = (
  doc: PdfDoc,
  sp: Spacer,
  heading: string,
  options: readonly DietPlanPdfOption[],
  left: number,
  width: number,
): void => {
  if (options.length === 0) return;

  // 4. Section header — spaceBefore 12, spaceAfter 5
  const meal: Line = {
    text: heading,
    before: 12,
    style: {
      font: 'Helvetica-Bold',
      size: 12.5,
      color: PRIMARY,
      width,
      align: 'left',
      leading: 15,
      x: left,
    },
  };

  options.forEach((option, index) => {
    const title = option.title.trim();
    // 5. Option title — only if non-empty; spaceBefore 7, spaceAfter 3
    const titleLine: Line = {
      text: title,
      before: 7,
      style: {
        font: 'Helvetica-Bold',
        size: 10.5,
        color: ACCENT,
        width,
        align: 'left',
        leading: 13,
        x: left,
      },
    };
    const [first] = option.items;
    keepTogether(doc, [
      ...(index === 0 ? [meal] : []),
      ...(title.length > 0 ? [titleLine] : []),
      ...(first === undefined ? [] : [bullet(doc, first, left, width)]),
    ]);
    if (index === 0) {
      sp.before(meal.before);
      writeLine(doc, meal.text, meal.style);
      sp.after(5);
    }
    if (title.length > 0) {
      sp.before(titleLine.before);
      writeLine(doc, titleLine.text, titleLine.style);
      sp.after(3);
    }
    for (const item of option.items) {
      writeBulletItem(doc, sp, item, left, width);
    }
  });
};

/** Food / note bullet: "•  {text}" (two spaces), leftIndent 12, SB/SA 1.5, leading 13. */
const bullet = (doc: PdfDoc, itemText: string, left: number, width: number): Line => {
  const hang = doc.font('Helvetica').fontSize(10).widthOfString('•  ');
  return {
    text: `•  ${itemText.trim()}`,
    before: 1.5,
    style: {
      font: 'Helvetica',
      size: 10,
      color: DARK,
      width: width - 12 - hang,
      align: 'left',
      leading: 13,
      x: left + 12 + hang,
      indent: -hang,
    },
  };
};

const writeBulletItem = (
  doc: PdfDoc,
  sp: Spacer,
  itemText: string,
  left: number,
  width: number,
): void => {
  if (itemText.trim().length === 0) return;
  const line = bullet(doc, itemText, left, width);
  sp.before(line.before);
  writeLine(doc, line.text, line.style);
  sp.after(1.5);
};

type LineStyle = {
  font: string;
  size: number;
  color: string;
  width: number;
  align: 'left' | 'center';
  leading: number;
  x: number;
  indent?: number;
};

type Line = { text: string; before: number; style: LineStyle };

const textOptions = (style: LineStyle) => ({
  width: style.width,
  align: style.align,
  lineGap: Math.max(0, style.leading - style.size),
  indent: style.indent ?? 0,
});

const writeLine = (doc: PdfDoc, text: string, style: LineStyle): void => {
  doc.font(style.font).fontSize(style.size).fillColor(style.color);
  doc.text(text, style.x, doc.y, textOptions(style));
};

const keepTogether = (doc: PdfDoc, lines: readonly Line[]): void => {
  const height = lines.reduce((sum, { text, before, style }) => {
    doc.font(style.font).fontSize(style.size);
    return sum + before + doc.heightOfString(text, textOptions(style));
  }, 0);
  if (doc.y + height > doc.page.maxY()) doc.addPage();
};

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
