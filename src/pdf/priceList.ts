/** Bulk price list PDF. Port of v2.1's makeList. */
import type { jsPDF } from 'jspdf';
import { inr2, num } from '../engine/num';
import { materialsOf } from '../engine/pricing';
import type { Config, Job, Result } from '../engine/types';
import type { PdfAssets } from './fonts';
import { CREAM, footer, GREY, header, NAVY, newDoc, page, WHITE } from './layout';

export interface PriceListInput {
  job: Job;
  cfg: Config;
  rows: { q: number; r: Result }[];
  date: string;
}

export function makePriceListPdf({ job, cfg: C, rows, date }: PriceListInput, a: PdfAssets): jsPDF {
  const doc = newDoc(a);
  const p = page(doc);
  const { X0, X1 } = p;
  const B = C.biz;
  const gst = num(C.gst);
  p.bg();
  header(p, a, B.name, B.tag, 'PRICE LIST');
  let y = 44;
  p.label('Item', 10.4, y);
  p.f('IB', 11);
  p.t(doc.splitTextToSize(job.item.name || 'Printed item', 180)[0] ?? '', 10.4, y + 5);
  p.f('IR', 8.4, GREY);
  const desc =
    materialsOf(job) + (job.item.spec ? ', ' + job.item.spec : '') + (job.item.notes ? '. ' + job.item.notes : '');
  const dl: string[] = doc.splitTextToSize(desc, 180);
  p.t(dl, 10.4, y + 9.4);
  y += 16 + Math.max(0, dl.length - 1) * 3.6;

  const cols: [string, number, 'left' | 'right'][] = [
    ['Quantity', 11.5, 'left'],
    ['Price per piece', 95, 'right'],
    ['Order value', 145, 'right'],
    [`With ${gst}% GST`, 199, 'right'],
  ];
  const head = () => {
    p.box(X0, y, X1 - X0, 6, NAVY);
    p.f('IB', 8, WHITE);
    cols.forEach((c) => p.t(c[0], c[1], y + 4, { align: c[2] }));
    y += 6;
  };
  head();
  rows.forEach(({ q, r }, i) => {
    if (y + 6.6 > 270) {
      p.frame(y);
      doc.addPage();
      p.bg();
      p.pageTop = 8;
      y = 8;
      head();
    }
    if (i % 2) p.box(X0, y, X1 - X0, 6.6, CREAM);
    p.f('IS', 9);
    p.t(q + ' pcs', 11.5, y + 4.4);
    p.f('IB', 9.4);
    p.t(inr2(r.fairPiece), 95, y + 4.4, { align: 'right' });
    p.f('IR', 9);
    p.t(inr2(r.fairTotal), 145, y + 4.4, { align: 'right' });
    p.t(inr2(r.fairTotal * (1 + gst / 100)), 199, y + 4.4, { align: 'right' });
    y += 6.6;
  });
  p.hl(y, X0, X1, NAVY, 0.35);
  y += 6;
  p.f('IR', 8.3, GREY);
  p.t(
    `Prices valid for ${num(C.valid)} days from ${date}. Custom colours, finishes and add-ons are quoted separately.`,
    11.5,
    y,
  );
  y += 6;
  footer(p, y, B.line || B.name, [B.email, B.ph1, B.ph2].filter(Boolean).join('  ·  '), X1 - 2.7);
  return doc;
}
