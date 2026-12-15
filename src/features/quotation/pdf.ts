import { jsPDF } from 'jspdf';
import type { RoomShot } from '../visualizer/canvas/roomCapture';
import { BRAND, type CustomerDetails, formatDate, PRICE_ON_REQUEST, type QuoteItem } from './quotation';

/**
 * Quotation request PDF, built in the browser with jsPDF. Loaded only when a customer asks
 * for a quotation (see QuotationDialog), so it adds nothing to the first page load.
 */
export interface QuotationPdfInput {
  reference: string;
  date: Date;
  customer: CustomerDetails;
  items: QuoteItem[];
  /** Overall view of the room; null when the 3D room could not be pictured. */
  roomShot: RoomShot | null;
  /** One per item, same order. */
  surfaceShots: (RoomShot | null)[];
  configLink: string;
}

type RGB = [number, number, number];

// Theme colours (src/theme/tokens/colors).
const INK: RGB = [31, 28, 25];
const BRASS: RGB = [154, 118, 70];
const MUTED: RGB = [112, 105, 98];
const LINE: RGB = [226, 219, 208];
const PAPER: RGB = [250, 247, 242];

// A4 portrait, millimetres.
const PAGE_W = 210;
const PAGE_H = 297;
const M = 15;
const CONTENT_W = PAGE_W - 2 * M;
const FOOTER_Y = PAGE_H - 10;
const BOTTOM = FOOTER_Y - 8;

/**
 * The built-in PDF fonts only have Latin-1 letters. Common typographic marks are swapped for
 * plain ones and anything else (e.g. Urdu or Hindi script) becomes "?". The WhatsApp message
 * still carries the customer's text exactly as typed.
 */
export function pdfText(text: string): string {
  return text
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00b7/g, '-')
    .replace(/[^\t\n\r\u0020-\u007e\u00a0-\u00ff]/g, '?');
}

interface Picture {
  data: string;
  format: 'JPEG' | 'PNG';
  width: number;
  height: number;
}

async function loadPicture(src: string, format: Picture['format'], maxPx: number): Promise<Picture | null> {
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    await img.decode();
    const k = Math.min(1, maxPx / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    if (format === 'JPEG') {
      // Catalogue photos can have transparent parts: show them on white, not black.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return {
      data: canvas.toDataURL(format === 'JPEG' ? 'image/jpeg' : 'image/png', 0.88),
      format,
      width: canvas.width,
      height: canvas.height,
    };
  } catch {
    return null;
  }
}

const shotPicture = (s: RoomShot | null): Picture | null => (s ? { ...s, format: 'JPEG' } : null);

/** Size of a picture fitted inside a box, keeping its proportions. */
function fit(p: { width: number; height: number }, maxW: number, maxH: number) {
  const k = Math.min(maxW / p.width, maxH / p.height);
  return { w: p.width * k, h: p.height * k };
}

class Writer {
  readonly doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  y = M;

  constructor(private readonly reference: string, readonly logo: Picture | null) {}

  color(c: RGB) {
    this.doc.setTextColor(...c);
  }

  font(style: 'normal' | 'bold', size: number, family: 'helvetica' | 'times' = 'helvetica') {
    this.doc.setFont(family, style);
    this.doc.setFontSize(size);
  }

  rule(y = this.y, color: RGB = LINE, weight = 0.3) {
    this.doc.setDrawColor(...color);
    this.doc.setLineWidth(weight);
    this.doc.line(M, y, PAGE_W - M, y);
  }

  /** Starts a new page when `height` would not fit above the footer. */
  ensure(height: number) {
    if (this.y + height <= BOTTOM) return;
    this.doc.addPage();
    this.pageHeader();
  }

  /** Short header on pages after the first. */
  pageHeader() {
    if (this.logo) {
      const { w, h } = fit(this.logo, 9, 9);
      this.doc.addImage(this.logo.data, this.logo.format, M, 9, w, h);
    }
    this.font('bold', 10, 'times');
    this.color(INK);
    this.doc.text(pdfText(BRAND), M + 12, 14.5);
    this.font('normal', 8.5);
    this.color(MUTED);
    this.doc.text(`Quotation request ${this.reference}`, PAGE_W - M, 14.5, { align: 'right' });
    this.rule(20);
    this.y = 28;
  }

  heading(text: string) {
    this.ensure(14);
    this.font('bold', 8);
    this.color(BRASS);
    this.doc.setCharSpace(0.6);
    this.doc.text(pdfText(text.toUpperCase()), M, this.y);
    this.doc.setCharSpace(0);
    this.y += 2.5;
    this.rule();
    this.y += 6;
  }

  /** Label and value rows; the value wraps within its column. */
  rows(rows: [string, string][], x = M, width = CONTENT_W, labelW = 42) {
    const lineH = 4.6;
    for (const [label, value] of rows) {
      this.font('normal', 9.5);
      const lines = this.doc.splitTextToSize(pdfText(value), width - labelW) as string[];
      this.ensure(lines.length * lineH + 1.5);
      this.color(MUTED);
      this.doc.text(pdfText(label), x, this.y);
      this.color(INK);
      this.doc.text(lines, x + labelW, this.y);
      this.y += lines.length * lineH + 1.5;
    }
  }

  picture(p: Picture | null, maxH: number, missing: string) {
    if (!p) {
      this.ensure(16);
      this.doc.setFillColor(...PAPER);
      this.doc.setDrawColor(...LINE);
      this.doc.roundedRect(M, this.y, CONTENT_W, 14, 1.5, 1.5, 'FD');
      this.font('normal', 9);
      this.color(MUTED);
      this.doc.text(pdfText(missing), PAGE_W / 2, this.y + 8.5, { align: 'center' });
      this.y += 20;
      return;
    }
    const { w, h } = fit(p, CONTENT_W, maxH);
    this.ensure(h + 4);
    this.doc.addImage(p.data, p.format, M + (CONTENT_W - w) / 2, this.y, w, h, undefined, 'FAST');
    this.y += h + 6;
  }

  /** Footer on every page, once all pages exist. */
  footers() {
    const pages = this.doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      this.doc.setPage(i);
      this.rule(FOOTER_Y - 4.5);
      this.font('normal', 7.5);
      this.color(MUTED);
      this.doc.text(
        pdfText(`${BRAND} - ${PRICE_ON_REQUEST}. The quotation is shared with you on WhatsApp.`),
        M,
        FOOTER_Y,
      );
      this.doc.text(`Page ${i} of ${pages}`, PAGE_W - M, FOOTER_Y, { align: 'right' });
    }
  }
}

function firstPage(w: Writer, input: QuotationPdfInput) {
  const { doc } = w;
  // Brand band.
  doc.setFillColor(...PAPER);
  doc.rect(0, 0, PAGE_W, 40, 'F');
  let textX = M;
  if (w.logo) {
    const { w: lw, h: lh } = fit(w.logo, 22, 22);
    doc.addImage(w.logo.data, w.logo.format, M, 9, lw, lh);
    textX = M + lw + 5;
  }
  w.font('bold', 19, 'times');
  w.color(INK);
  doc.text(pdfText(BRAND), textX, 18);
  w.font('normal', 9);
  w.color(MUTED);
  doc.text('CNC carving, MDF grill and 3D boards, sandstone and wall panels', textX, 23.5);
  w.font('bold', 11);
  w.color(BRASS);
  doc.text('QUOTATION REQUEST', textX, 31);

  w.font('normal', 8);
  w.color(MUTED);
  doc.text('Reference', PAGE_W - M, 15, { align: 'right' });
  doc.text('Date', PAGE_W - M, 26, { align: 'right' });
  w.font('bold', 10.5);
  w.color(INK);
  doc.text(input.reference, PAGE_W - M, 20, { align: 'right' });
  doc.text(formatDate(input.date), PAGE_W - M, 31, { align: 'right' });
  w.rule(40, BRASS, 0.6);
  w.y = 50;

  const c = input.customer;
  const given = (v: string) => v.trim() || 'Not provided';
  w.heading('Customer details');
  w.rows([
    ['Name', given(c.name)],
    ['Phone', given(c.phone)],
    ['City / location', given(c.location)],
    ['Requirements', c.notes.trim() || 'None'],
  ]);
  w.y += 4;

  w.heading('Customized room');
  w.picture(shotPicture(input.roomShot), 92, 'Room preview not available on this device.');

  w.heading('Selected designs');
  const cols = [M, M + 8, M + 52, M + 82];
  const head = ['#', 'Surface', 'Design code', 'Product'];
  w.ensure(10);
  w.font('bold', 8.5);
  w.color(MUTED);
  head.forEach((h, i) => doc.text(h, cols[i], w.y));
  doc.text('Price', PAGE_W - M, w.y, { align: 'right' });
  w.y += 2.2;
  w.rule();
  w.y += 5;
  input.items.forEach((item, i) => {
    w.ensure(7);
    w.font('normal', 9.5);
    w.color(INK);
    doc.text(String(i + 1), cols[0], w.y);
    doc.text(pdfText(item.surfaceLabel), cols[1], w.y);
    w.font('bold', 9.5);
    doc.text(pdfText(item.product.code), cols[2], w.y);
    w.font('normal', 9.5);
    const name = doc.splitTextToSize(pdfText(item.product.name), PAGE_W - M - 34 - cols[3]) as string[];
    doc.text(name[0] ?? '', cols[3], w.y);
    w.color(BRASS);
    doc.text(PRICE_ON_REQUEST, PAGE_W - M, w.y, { align: 'right' });
    w.y += 6.5;
  });
  w.y += 2;

  w.heading('Design configuration');
  w.font('normal', 9.5);
  w.color(MUTED);
  doc.text('Opens this customized room on the ASK CNC website:', M, w.y);
  w.y += 5.5;
  w.font('bold', 10);
  doc.setTextColor(47, 143, 224);
  doc.textWithLink('Open the customized room', M, w.y, { url: input.configLink });
  w.y += 6;
}

async function itemPage(w: Writer, input: QuotationPdfInput, item: QuoteItem, index: number) {
  const { doc } = w;
  doc.addPage();
  w.pageHeader();

  w.font('normal', 8);
  w.color(BRASS);
  doc.text(pdfText(`DESIGN ${index + 1} OF ${input.items.length}  -  ${item.category.toUpperCase()}`), M, w.y);
  w.y += 7;
  w.font('bold', 17, 'times');
  w.color(INK);
  doc.text(pdfText(`${item.surfaceLabel}: ${item.product.code}`), M, w.y);
  w.y += 5.5;
  w.font('normal', 10);
  w.color(MUTED);
  doc.text(pdfText(item.product.name), M, w.y);
  w.y += 6;

  w.picture(shotPicture(input.surfaceShots[index]), 98, `${item.surfaceLabel} preview not available on this device.`);

  // Catalogue photo on the left, specification on the right.
  const top = w.y;
  const photoW = 52;
  const photoH = 72;
  const photo = await loadPicture(item.product.image, 'JPEG', 900);
  doc.setFillColor(...PAPER);
  doc.setDrawColor(...LINE);
  doc.roundedRect(M, top, photoW, photoH, 1.5, 1.5, 'FD');
  if (photo) {
    const { w: pw, h: ph } = fit(photo, photoW - 6, photoH - 6);
    doc.addImage(photo.data, 'JPEG', M + (photoW - pw) / 2, top + (photoH - ph) / 2, pw, ph, undefined, 'FAST');
  } else {
    w.font('normal', 8);
    w.color(MUTED);
    doc.text('Catalogue image', M + photoW / 2, top + photoH / 2, { align: 'center' });
  }
  w.font('normal', 7.5);
  w.color(MUTED);
  doc.text('Catalogue image', M + photoW / 2, top + photoH + 4, { align: 'center' });

  const specX = M + photoW + 8;
  w.y = top + 4;
  w.rows(
    [
      ['Product', item.product.name],
      ['Design code', item.product.code],
      ['Category', item.category],
      ['Material', item.material],
      ['Design size', item.designSize],
      ['Area to cover', item.areaSize],
      ['Thickness', item.thickness],
      ['Finish', item.finish],
      ['Layout', item.layout],
      ['Pattern scale', item.scale],
      ['Direction', item.direction],
      ['LED backlight', item.backlight],
      ['Price', PRICE_ON_REQUEST],
    ],
    specX,
    PAGE_W - M - specX,
    30,
  );
  w.y = Math.max(w.y, top + photoH + 8) + 2;

  if (item.previewOnly) {
    w.font('normal', 8.5);
    const note = doc.splitTextToSize(
      'The room shows a preview of this design. Exact sizes, thickness and finish are confirmed with your quotation.',
      CONTENT_W,
    ) as string[];
    w.ensure(note.length * 4 + 2);
    w.color(MUTED);
    doc.text(note, M, w.y);
    w.y += note.length * 4 + 2;
  }
}

export async function buildQuotationPdf(input: QuotationPdfInput): Promise<Blob> {
  // The same mark as the site header.
  const logo = await loadPicture('/brand/ask-mark.png', 'PNG', 400);
  const w = new Writer(input.reference, logo);
  w.doc.setProperties({
    title: `Quotation request ${input.reference}`,
    subject: 'Quotation request',
    author: BRAND,
    creator: BRAND,
  });
  firstPage(w, input);
  for (let i = 0; i < input.items.length; i++) await itemPage(w, input, input.items[i], i);
  w.footers();
  return w.doc.output('blob');
}
