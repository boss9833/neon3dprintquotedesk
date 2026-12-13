/** Page primitives shared by every Neon Visuals document (A4, mm). Ported from v2.1. */
import { jsPDF } from 'jspdf';
import type { PdfAssets } from './fonts';

export type RGB = [number, number, number];
export const NAVY: RGB = [26, 26, 46];
export const GOLD: RGB = [196, 163, 90];
export const IVORY: RGB = [250, 250, 247];
export const CREAM: RGB = [243, 236, 221];
export const CREAM2: RGB = [237, 228, 207];
export const PILL: RGB = [243, 234, 214];
export const LINE: RGB = [224, 220, 210];
export const GREY: RGB = [110, 110, 124];
export const MAROON: RGB = [124, 45, 54];
export const WHITE: RGB = [255, 255, 255];

export type FontKey = 'IR' | 'IS' | 'IB';

export function newDoc(a: PdfAssets): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.addFileToVFS('IR.ttf', a.R);
  doc.addFont('IR.ttf', 'IR', 'normal');
  doc.addFileToVFS('IS.ttf', a.S);
  doc.addFont('IS.ttf', 'IS', 'normal');
  doc.addFileToVFS('IB.ttf', a.B);
  doc.addFont('IB.ttf', 'IB', 'normal');
  return doc;
}

export interface Page {
  doc: jsPDF;
  W: number;
  X0: number;
  X1: number;
  pageTop: number;
  bg(): void;
  f(font: FontKey, size: number, col?: RGB): void;
  t(s: string | string[], x: number, y: number, o?: Record<string, unknown>): void;
  hl(y: number, x0?: number, x1?: number, col?: RGB, w?: number): void;
  vl(x: number, y0: number, y1: number, col?: RGB, w?: number): void;
  box(x: number, y: number, w: number, h: number, col: RGB): void;
  label(s: string, x: number, y: number): void;
  frame(y1: number): void;
}

export function page(doc: jsPDF): Page {
  const X0 = 8;
  const X1 = 202;
  const api: Page = {
    doc,
    W: 210,
    X0,
    X1,
    pageTop: 5.5,
    bg() {
      doc.setFillColor(...IVORY);
      doc.rect(0, 0, 210, 297, 'F');
    },
    f(font, size, col = NAVY) {
      doc.setFont(font, 'normal');
      doc.setFontSize(size);
      doc.setTextColor(...col);
    },
    t(s, x, y, o = {}) {
      doc.text(Array.isArray(s) ? s : String(s), x, y, o);
    },
    hl(y, x0 = X0, x1 = X1, col = LINE, w = 0.25) {
      doc.setDrawColor(...col);
      doc.setLineWidth(w);
      doc.line(x0, y, x1, y);
    },
    vl(x, y0, y1, col = LINE, w = 0.25) {
      doc.setDrawColor(...col);
      doc.setLineWidth(w);
      doc.line(x, y0, x, y1);
    },
    box(x, y, w, h, col) {
      doc.setFillColor(...col);
      doc.rect(x, y, w, h, 'F');
    },
    label(s, x, y) {
      api.f('IB', 6.8, GOLD);
      doc.text(s.toUpperCase(), x, y, { charSpace: 0.45 });
    },
    frame(y1) {
      doc.setDrawColor(...NAVY);
      doc.setLineWidth(0.45);
      doc.rect(X0, api.pageTop, X1 - X0, y1 - api.pageTop);
    },
  };
  return api;
}

/** Logo, brand name, tagline and the gold-and-navy title band. */
export function header(p: Page, a: PdfAssets, brand: string, tag: string, title: string, msme?: string, copy?: string) {
  const { doc, X0, X1 } = p;
  doc.addImage(a.logo, 'PNG', 10.9, 8.8, 15.7, 15.7);
  p.f('IB', 20);
  p.t(brand || 'Neon Visuals', 30.2, 16.4);
  p.f('IR', 9, GREY);
  p.t(tag || '', 30.2, 21.3);
  if (msme) {
    p.f('IR', 8, GREY);
    p.t('MSME: ' + msme, 30.2, 25.4);
  }
  if (copy) {
    p.f('IB', 7.4);
    const w = doc.getTextWidth(copy) + 7;
    doc.setFillColor(...PILL);
    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.4);
    doc.roundedRect(X1 - 2.7 - w, 8.5, w, 5.8, 1.4, 1.4, 'FD');
    p.t(copy, X1 - 2.7 - w / 2, 12.4, { align: 'center' });
  }
  p.box(X0, 28.2, X1 - X0, 0.75, GOLD);
  p.box(X0, 28.95, X1 - X0, 8, NAVY);
  p.f('IB', 12.5, WHITE);
  const tw = doc.getTextWidth(title) + (title.length - 1) * 2.05;
  p.t(title, 105 - tw / 2, 34.4, { charSpace: 2.05 });
}

/** Navy footer band, then close the frame. Returns the new y. */
export function footer(p: Page, y: number, line: string, contacts: string, rightX: number): number {
  p.box(p.X0, y, p.X1 - p.X0, 7.7, NAVY);
  p.f('IR', 8.3, WHITE);
  p.t(line, 11.5, y + 4.9);
  p.t(contacts, rightX, y + 4.9, { align: 'right' });
  const y2 = y + 7.7;
  p.frame(y2);
  return y2;
}
