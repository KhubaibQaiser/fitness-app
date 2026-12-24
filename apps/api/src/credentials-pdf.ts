import PDFDocument from 'pdfkit';
import { errorForLog } from '@gymos/db';
import type { IntakeForm } from '@gymos/modules/coaching';
import { consentFormSections } from './consent-form-rows';

const INK = '#111111';
const MUTED = '#555555';
const RULE = '#dddddd';
const SIDE_FILL = '#f1f1ef';
const PAPER = '#ffffff';
const REGULAR = 'Helvetica';
const BOLD = 'Helvetica-Bold';

const SIDE_WIDTH = 187.5;
const SIDE_PAD = 21;
const MARGINS = { top: 47, bottom: 57, left: 42, right: SIDE_WIDTH + 27 };
const SIZE = { title: 20.25, side: 15, section: 11.25, body: 10.125, caption: 9, footer: 8.25 };
const TITLE = { gap: 5.3, lineGap: -4, noteGap: 5 };
const LABEL_WIDTH = 109.5;
const ROW_PAD = 5.5;
const SECTION_GAP = 18;
const SECTION_TITLE_HEIGHT = 20;
const RULE_WIDTH = 0.75;
const CONSENT_TOP = 78;
const CONSENT_LINE_GAP = 3;
const SIGNATURE = { height: 54, line: 679, lineWidth: 1.1, inset: 5 };
const SIGNED_BY = { caption: 13, name: 38, valueGap: 14, signedOnGap: 14 };
const FOOTER_FROM_BOTTOM = 38;

const DAMAGED_SIGNATURE = 'The saved signature picture is damaged and cannot be shown.';

type Doc = InstanceType<typeof PDFDocument>;

const signatureImage = (base64: string): Buffer | null => {
  const image = Buffer.from(base64.slice(base64.indexOf(',') + 1), 'base64');
  try {
    new PDFDocument().image(image);
    return image;
  } catch (error) {
    console.error('[intake-form] saved signature picture is unreadable', errorForLog(error));
    return null;
  }
};

const paintSide = (doc: Doc): void => {
  doc
    .save()
    .rect(doc.page.width - SIDE_WIDTH, 0, SIDE_WIDTH, doc.page.height)
    .fill(SIDE_FILL)
    .restore();
};

const drawRecord = (doc: Doc, { details, detailsAsOf }: IntakeForm): void => {
  const { left, top } = MARGINS;
  const right = doc.page.width - MARGINS.right;
  const bottom = doc.page.height - MARGINS.bottom;
  const valueX = left + LABEL_WIDTH;
  const valueWidth = right - valueX;

  doc.font(REGULAR).fontSize(SIZE.body).fillColor(MUTED).text(details.studio, left, top);
  doc.y += TITLE.gap;
  doc.font(BOLD).fontSize(SIZE.title).fillColor(INK);
  doc.text('Client intake', { lineGap: TITLE.lineGap });
  if (detailsAsOf !== null) {
    doc.y += TITLE.noteGap;
    doc.font(REGULAR).fontSize(SIZE.body).fillColor(MUTED).text(`Details as of ${detailsAsOf}`);
  }

  for (const { title, rows } of consentFormSections(details)) {
    doc.y += SECTION_GAP;
    rows.forEach(([label, value], index) => {
      doc.font(BOLD).fontSize(SIZE.body);
      const height = doc.heightOfString(value, { width: valueWidth }) + 2 * ROW_PAD;
      const needed = height + (index === 0 ? SECTION_TITLE_HEIGHT : 0);
      if (doc.y + needed > bottom && doc.y > top) doc.addPage();
      if (index === 0) {
        const titleY = doc.y;
        doc.fontSize(SIZE.section).fillColor(INK).text(title, left, titleY);
        doc.y = titleY + SECTION_TITLE_HEIGHT;
      }
      const y = doc.y + ROW_PAD;
      doc.font(REGULAR).fontSize(SIZE.body).fillColor(MUTED).text(label, left, y);
      doc.font(BOLD).fillColor(INK).text(value, valueX, y, { width: valueWidth });
      doc.y += ROW_PAD;
      doc.moveTo(left, doc.y).lineTo(right, doc.y).lineWidth(RULE_WIDTH).stroke(RULE);
    });
  }
};

const drawConsent = (doc: Doc, form: IntakeForm): void => {
  const x = doc.page.width - SIDE_WIDTH + SIDE_PAD;
  const width = SIDE_WIDTH - 2 * SIDE_PAD;
  const signature = signatureImage(form.signaturePngBase64);
  const signed = (caption: string, value: string, y: number) => {
    doc.font(REGULAR).fontSize(SIZE.caption).fillColor(MUTED).text(caption, x, y, { width });
    doc.font(BOLD).fontSize(SIZE.body).fillColor(INK);
    doc.text(value, x, y + SIGNED_BY.valueGap, { width });
  };
  doc.font(BOLD).fontSize(SIZE.body);
  const extraNameHeight =
    doc.heightOfString(form.details.name, { width }) - doc.currentLineHeight(true);
  const line = SIGNATURE.line - extraNameHeight;
  const paperTop = line - SIGNATURE.height;

  doc.font(BOLD).fontSize(SIZE.side).fillColor(INK).text('Consent', x, MARGINS.top, { width });
  doc
    .font(REGULAR)
    .fontSize(SIZE.body)
    .text(form.consentText, x, CONSENT_TOP, { width, lineGap: CONSENT_LINE_GAP });

  doc.rect(x, paperTop, width, SIGNATURE.height).fill(PAPER);
  if (signature === null) {
    doc
      .fontSize(SIZE.caption)
      .fillColor(MUTED)
      .text(DAMAGED_SIGNATURE, x + SIGNATURE.inset, paperTop + SIGNATURE.inset, {
        width: width - 2 * SIGNATURE.inset,
      });
  } else {
    doc.image(signature, x + SIGNATURE.inset, paperTop + SIGNATURE.inset, {
      fit: [width - 2 * SIGNATURE.inset, SIGNATURE.height - 2 * SIGNATURE.inset],
      valign: 'bottom',
    });
  }
  doc
    .moveTo(x, line)
    .lineTo(x + width, line)
    .lineWidth(SIGNATURE.lineWidth)
    .stroke(INK);
  doc.font(REGULAR).fontSize(SIZE.caption).fillColor(MUTED);
  doc.text('Client signature', x, line + SIGNED_BY.caption, { width });
  signed('Name', form.details.name, line + SIGNED_BY.name);
  signed('Signed on', form.signedOn, doc.y + SIGNED_BY.signedOnGap);
};

const drawFooters = (doc: Doc, name: string): void => {
  const { start, count } = doc.bufferedPageRange();
  const { left } = MARGINS;
  const width = doc.page.width - left - MARGINS.right;
  for (let page = start; page < start + count; page += 1) {
    doc.switchToPage(page);
    doc.page.margins.bottom = 0;
    const y = doc.page.height - FOOTER_FROM_BOTTOM;
    const pages = `Page ${page + 1} of ${count}`;
    doc.font(REGULAR).fontSize(SIZE.footer).fillColor(MUTED);
    doc.text(`Client intake and consent, ${name}`, left, y, {
      width: width - doc.widthOfString(pages) - SIDE_PAD,
      height: SIZE.footer,
      ellipsis: true,
    });
    doc.text(pages, left, y, { width, align: 'right' });
  }
};

export const renderCredentialsPdf = (form: IntakeForm): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: MARGINS,
      bufferPages: true,
      lang: 'en',
      info: { Title: `Client intake and consent, ${form.details.name}` },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.on('pageAdded', () => {
      paintSide(doc);
      doc.fillColor(INK);
    });

    paintSide(doc);
    drawConsent(doc, form);
    drawRecord(doc, form);
    drawFooters(doc, form.details.name);
    doc.end();
  });

export const credentialsFilename = (name: string): string => {
  const safe = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `client-${safe || 'credentials'}-credentials.pdf`;
};
