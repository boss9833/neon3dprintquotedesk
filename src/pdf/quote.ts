/**
 * Quotation, proforma invoice and tax invoice. A faithful port of v2.1's
 * makePDF: same positions, sizes and colours as the company's invoice NV/26-27/0013.
 */
import type { jsPDF } from 'jspdf';
import { sellerState, stateName, totals } from '../engine/gst';
import { inr2, num } from '../engine/num';
import { DOC_TITLE } from '../engine/numbering';
import { amountWords } from '../engine/words';
import type { Config, Customer, DocType, QuoteItem } from '../engine/types';
import type { PdfAssets } from './fonts';
import { CREAM, CREAM2, GREY, header, LINE, MAROON, NAVY, newDoc, page, footer, WHITE } from './layout';
import { makeQr, upiLink } from './qr';

export interface PdfOptions {
  doc: DocType;
  no: string;
  date: string;
  until: string;
  copy: string;
  rcm: 'No' | 'Yes';
  bd: boolean;
  spec: boolean;
  hsn: boolean;
  words: boolean;
  bank: boolean;
  qr: boolean;
  sign: boolean;
  terms: boolean;
  disc: boolean;
  msme: boolean;
}

export interface QuoteInput {
  items: QuoteItem[];
  cust: Customer;
  cfg: Config;
  o: PdfOptions;
}

/** Default toggles per document type. */
export function defaultOptions(doc: DocType): Omit<PdfOptions, 'no' | 'date' | 'until'> {
  const isQ = doc === 'q';
  return {
    doc,
    copy: isQ ? '' : 'ORIGINAL FOR RECIPIENT',
    rcm: 'No',
    bd: false,
    spec: true,
    hsn: !isQ,
    words: true,
    bank: true,
    qr: !isQ,
    sign: true,
    terms: true,
    disc: true,
    msme: true,
  };
}

export function makeQuotePdf({ items, cust: cu, cfg: C, o }: QuoteInput, a: PdfAssets): jsPDF {
  const doc = newDoc(a);
  const p = page(doc);
  const { X0, X1 } = p;
  const B = C.biz;
  const T = totals(items, cu.state, C);
  const gst = num(C.gst);
  const NOL = { q: 'Quotation No.', pi: 'Proforma No.', inv: 'Invoice No.' }[o.doc];
  const fmt = (iso: string) => iso || '';
  p.bg();
  let y: number;

  /* header */
  header(p, a, B.name, B.tag, DOC_TITLE[o.doc], o.msme ? B.msme : '', o.copy);

  /* seller / meta */
  const MID = 105.1;
  const L = 10.4;
  const RX = 106.9;
  const RR = X1 - 2.2;
  y = 41.3;
  p.label('From (seller)', L, y);
  p.f('IB', 10.8);
  p.t(B.legal || B.name, L, 45.7);
  let ly = 49.6;
  if (B.prop) {
    p.f('IS', 8.4);
    p.t(B.prop, L, ly);
    ly += 3.9;
  }
  p.f('IR', 8.4);
  const al: string[] = doc.splitTextToSize(B.addr || '', MID - L - 3);
  p.t(al, L, ly);
  ly += al.length * 3.7 + 1.2;
  if (B.gstin) {
    p.f('IB', 8.4);
    p.t('GSTIN:', L, ly);
    let x = L + doc.getTextWidth('GSTIN: ');
    p.f('IR', 8.4);
    p.t(B.gstin, x, ly);
    x += doc.getTextWidth(B.gstin + '   ');
    if (B.pan) {
      p.f('IR', 8.4);
      p.t('PAN: ' + B.pan, x, ly);
    }
    ly += 3.9;
  }
  const ss = sellerState(C);
  p.f('IB', 8.4);
  p.t('State:', L, ly);
  p.f('IR', 8.4);
  p.t(` ${ss} — ${stateName(ss)}`, L + doc.getTextWidth('State:'), ly);
  ly += 2.6;
  p.f('IR', 8.4, GREY);
  p.t(NOL, RX, 41.3);
  p.f('IB', 12.6, MAROON);
  p.t(o.no, RR, 43, { align: 'right' });
  const meta: [string, string][] = [
    [o.doc === 'q' ? 'Quotation Date' : o.doc === 'pi' ? 'Proforma Date' : 'Invoice Date', fmt(o.date)],
    [o.doc === 'q' ? 'Valid Until' : 'Due Date', fmt(o.until)],
    ['Type', o.doc === 'q' ? 'Quotation' : o.doc === 'pi' ? 'Proforma' : 'Standard'],
  ];
  meta.forEach((m, i) => {
    p.f('IR', 8.4, GREY);
    p.t(m[0], RX, 47.1 + i * 3.75);
    p.f('IB', 8.4);
    p.t(m[1], RR, 47.1 + i * 3.75, { align: 'right' });
  });
  const sTop = 36.95;
  const sBot = Math.max(ly + 1.5, 72.7);
  p.vl(MID, sTop, sBot);
  p.hl(sBot);

  /* buyer */
  y = sBot + 4.2;
  p.label('Bill to (buyer)', L, y);
  p.label('Place of supply', RX, y);
  let by = y + 4.4;
  p.f('IB', 10.8);
  const bname = (cu.company || cu.name || 'Customer').toUpperCase();
  const bl: string[] = doc.splitTextToSize(bname, MID - L - 3);
  p.t(bl, L, by);
  by += bl.length * 4.3;
  p.f('IR', 8.4);
  const blines: string[] = [];
  if (cu.company && cu.name) blines.push(cu.name);
  if (cu.addr) blines.push(...(doc.splitTextToSize(cu.addr, MID - L - 3) as string[]));
  blines.push(`${stateName(cu.state)}`);
  blines.forEach((t) => {
    p.t(t, L, by);
    by += 3.7;
  });
  by += 1.2;
  if (cu.gstin) {
    p.f('IB', 8.4);
    p.t('GSTIN:', L, by);
    p.f('IR', 8.4);
    p.t(' ' + cu.gstin, L + doc.getTextWidth('GSTIN:'), by);
    by += 3.6;
  }
  if (cu.email) {
    p.f('IR', 8.4);
    p.t(cu.email, L, by);
    by += 3.6;
  }
  if (cu.phone) {
    p.f('IR', 8.4);
    p.t(cu.phone, L, by);
    by += 3.6;
  }
  p.f('IB', 10.8);
  const posLines: string[] = doc.splitTextToSize(
    `${stateName(cu.state)} / ${T.intra ? 'Intra-state' : 'Inter-state'}`,
    RR - RX,
  );
  p.t(posLines, RX, y + 4.4);
  const bBot = Math.max(by + 1, y + 20);
  p.vl(MID, sBot, bBot);

  /* items */
  const cols = { n: 9.9, d: 19.6, h: 91.2, q: 128.4, u: 135.8, r: 172.7, t: 200 };
  const head = (yy: number) => {
    p.box(X0, yy, X1 - X0, 5.5, NAVY);
    p.f('IB', 7.8, WHITE);
    p.t('#', cols.n, yy + 3.7);
    p.t('Description', cols.d, yy + 3.7);
    p.t('HSN/SAC', cols.h, yy + 3.7);
    p.t('Qty', cols.q, yy + 3.7, { align: 'right' });
    p.t('UQC', cols.u, yy + 3.7);
    p.t('Rate', cols.r, yy + 3.7, { align: 'right' });
    p.t('Taxable', cols.t, yy + 3.7, { align: 'right' });
  };
  y = bBot;
  head(y);
  y += 5.5;
  const pageBreak = (withHead = false) => {
    p.frame(y);
    doc.addPage();
    p.bg();
    p.pageTop = 8;
    y = 8;
    if (withHead) {
      head(y);
      y += 5.5;
    }
  };
  items.forEach((x, i) => {
    p.f('IS', 8.4);
    const nl: string[] = doc.splitTextToSize(x.name, cols.h - cols.d - 3);
    const subs: string[] = [];
    if (x.notes) subs.push(x.notes);
    if (o.spec) {
      subs.push(x.mats + (x.spec ? ', ' + x.spec : ''));
      subs.push(`${x.plates} plate${x.plates === 1 ? '' : 's'}, about ${x.hrs.toFixed(1)} print hours`);
    }
    p.f('IR', 7.6);
    const sl = subs.flatMap((s) => doc.splitTextToSize(s, cols.h - cols.d - 3) as string[]);
    const h = 3 + nl.length * 3.6 + sl.length * 3.2 + 2.2;
    if (y + h > 270) pageBreak(true);
    const by0 = y + 4.4;
    p.f('IR', 8.4);
    p.t(String(i + 1), cols.n, by0);
    p.f('IS', 8.4);
    p.t(nl, cols.d, by0);
    p.f('IR', 7.6, GREY);
    if (sl.length) p.t(sl, cols.d, by0 + nl.length * 3.6 - 0.4);
    p.f('IR', 8.4);
    p.t(x.hsn || '', cols.h, by0);
    p.t(String(x.qty), cols.q, by0, { align: 'right' });
    p.t(x.uqc || '-', cols.u, by0);
    p.t(inr2(x.rate), cols.r, by0, { align: 'right' });
    p.t(inr2(o.disc ? x.qty * x.rate : x.taxable), cols.t, by0, { align: 'right' });
    y += h;
    p.hl(y);
  });
  if (o.disc && T.disc > 0.004) {
    if (y + 7 > 270) pageBreak();
    p.f('IR', 8.4);
    p.t('Less: discount', cols.d, y + 4.4);
    p.t('− ' + inr2(T.disc), cols.t, y + 4.4, { align: 'right' });
    y += 6.4;
    p.hl(y);
  }
  p.hl(y, X0, X1, NAVY, 0.35);

  /* HSN summary + totals */
  const hsn: Record<string, number> = {};
  items.forEach((x) => {
    hsn[x.hsn] = (hsn[x.hsn] || 0) + x.taxable;
  });
  const totRows: [string, string][] = [['Taxable Value', inr2(T.taxable)]];
  if (T.intra) totRows.push([`CGST @ ${gst / 2}%`, inr2(T.cgst)], [`SGST @ ${gst / 2}%`, inr2(T.sgst)]);
  else totRows.push([`IGST @ ${gst}%`, inr2(T.igst)]);
  if (Math.abs(T.round) >= 0.005) totRows.push(['Round off', (T.round < 0 ? '− ' : '') + inr2(Math.abs(T.round))]);
  const blockH = Math.max(o.hsn ? 14 + Object.keys(hsn).length * 4.6 : 0, totRows.length * 5.3 + 10) + 2;
  if (y + blockH > 262) pageBreak();
  const top = y;
  const TX = 112.5;
  if (o.hsn) {
    p.label('HSN / SAC summary', L, y + 3.8);
    const ty = y + 6.3;
    p.box(X0 + 2.3, ty, TX - X0 - 4.6, 4.1, CREAM2);
    p.f('IB', 7.3);
    p.t('HSN/SAC', 11.5, ty + 2.9);
    p.t('Taxable', 66, ty + 2.9, { align: 'right' });
    p.t('Rate', 82.2, ty + 2.9, { align: 'right' });
    p.t('Tax', 108.5, ty + 2.9, { align: 'right' });
    let ry = ty + 4.1;
    Object.entries(hsn).forEach(([k, v]) => {
      p.f('IB', 7.6);
      p.t(k, 11.5, ry + 3.2);
      p.f('IR', 7.6);
      p.t(inr2(v), 66, ry + 3.2, { align: 'right' });
      p.t(gst + '%', 82.2, ry + 3.2, { align: 'right' });
      p.t(inr2((v * gst) / 100), 108.5, ry + 3.2, { align: 'right' });
      ry += 4.6;
      doc.setDrawColor(...LINE);
      doc.setLineWidth(0.2);
      doc.rect(X0 + 2.3, ty, TX - X0 - 4.6, ry - ty);
    });
  }
  let ty2 = y + 4.7;
  totRows.forEach((r) => {
    p.f('IR', 9.6, GREY);
    p.t(r[0], 114.5, ty2);
    p.f('IB', 9.6);
    p.t(r[1], RR, ty2, { align: 'right' });
    ty2 += 5.3;
  });
  p.hl(ty2 - 2.4, 114.5, RR, NAVY, 0.5);
  p.f('IB', 12.6);
  p.t('Grand Total', 114.5, ty2 + 3.4);
  p.f('IB', 14, MAROON);
  p.t(inr2(T.grand), RR, ty2 + 3.6, { align: 'right' });
  y = top + blockH;
  p.vl(TX, top, y);
  p.hl(y);

  /* amount in words */
  if (o.words) {
    if (y + 13 > 270) pageBreak();
    p.box(X0, y, X1 - X0, 12.7, CREAM);
    p.label('Amount in words', L, y + 3.7);
    p.f('IS', 8.8);
    p.t(amountWords(T.grand), L, y + 8.2);
    y += 12.7;
    p.hl(y);
  }
  if (o.doc !== 'q') {
    if (y + 6 > 270) pageBreak();
    p.f('IR', 8.3, GREY);
    p.t('Tax payable under reverse charge', 11.5, y + 3.4);
    p.f('IR', 8.3);
    p.t(o.rcm, RR, y + 3.4, { align: 'right' });
    y += 5.1;
    p.hl(y);
  }

  /* payment row */
  const showPay = o.bank || o.qr || o.sign;
  if (showPay) {
    if (y + 50 > 262) pageBreak();
    const top2 = y;
    const h2 = 50.3;
    const c1 = 79.7;
    const c2 = 139.7;
    if (o.bank) {
      p.label('Payment details', L, y + 4.2);
      p.f('IS', 8.8);
      p.t('NEFT / Bank Transfer', L, y + 8.3);
      const br: [string, string][] = [
        ['Bank', B.bank],
        ['A/c Name', B.acname],
        ['A/c No.', B.acno],
        ['IFSC', B.ifsc],
        ['Branch', B.branch],
      ];
      let ry = y + 12.7;
      br.forEach((r) => {
        if (!r[1]) return;
        p.f('IR', 8, GREY);
        p.t(r[0], 10.6, ry);
        p.f('IB', 8);
        const v: string[] = doc.splitTextToSize(r[1], c1 - 29.6 - 2);
        p.t(v, 29.6, ry);
        ry += 3.6 * v.length + 0.1;
      });
    }
    if (o.qr && B.upi && T.grand > 0) {
      const qr = makeQr(upiLink(B.upi, B.name, T.grand, o.no));
      const n = qr.size;
      const sz = 38;
      const cell = sz / (n + 2);
      const qx = (c1 + c2) / 2 - sz / 2;
      const qy = y + 2.6;
      p.box(qx, qy, sz, sz, WHITE);
      doc.setFillColor(0, 0, 0);
      for (let r = 0; r < n; r++)
        for (let c = 0; c < n; c++)
          if (qr.isDark(r, c)) doc.rect(qx + cell * (c + 1), qy + cell * (r + 1), cell + 0.02, cell + 0.02, 'F');
      p.f('IR', 8, GREY);
      p.t('Scan to pay ' + inr2(T.grand), (c1 + c2) / 2, y + 46.7, { align: 'center' });
    }
    if (o.sign) {
      const cx = (c2 + X1) / 2;
      p.f('IB', 8.8);
      p.t('For ' + (B.name || 'Neon Visuals'), cx, y + 14.6, { align: 'center' });
      try {
        doc.addImage(a.sign, 'PNG', cx - 8.5, y + 16.6, 17, 15.4);
      } catch {
        /* a broken signature image must not stop the document */
      }
      p.hl(y + 33, 147.8, 193.5, NAVY, 0.4);
      p.f('IB', 8.8);
      p.t('Authorised Signatory', cx, y + 36.3, { align: 'center' });
    }
    p.vl(c1, top2, top2 + h2);
    p.vl(c2, top2, top2 + h2);
    y += h2;
    p.hl(y);
  }
  if (y + 8 > 270) pageBreak();
  p.f('IR', 7.8, GREY);
  p.t(
    o.doc === 'inv'
      ? 'Certified that the particulars given above are true and correct. This is a computer-generated invoice.'
      : `This is a computer-generated ${o.doc === 'q' ? 'quotation' : 'proforma invoice'} and is not a tax invoice.`,
    105,
    y + 4.6,
    { align: 'center' },
  );
  y += 7.4;
  p.hl(y);

  /* terms */
  if (o.terms) {
    const tl = (C.terms || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (o.doc === 'q') tl.push(`Prices are valid until ${fmt(o.until)}.`);
    p.f('IR', 8.3);
    const wrapped = tl.flatMap((t) => doc.splitTextToSize('• ' + t, X1 - X0 - 8) as string[]);
    const need = 21 + (o.doc === 'q' || tl.length ? wrapped.length * 3.8 + 5 : 0);
    if (y + need > 270) pageBreak();
    p.f('IB', 9.8);
    p.t(
      `${o.doc === 'q' ? 'Quotation' : o.doc === 'pi' ? 'Proforma' : 'Invoice'} ${o.no} — Terms & Conditions`,
      11.5,
      y + 5.1,
    );
    p.label('Payment terms', 11.5, y + 10.4);
    p.f('IR', 8.3);
    const pl: string[] = doc.splitTextToSize(C.pay || '', X1 - X0 - 8);
    p.t(pl, 11.5, y + 14.4);
    let ty = y + 14.4 + pl.length * 3.8;
    if (wrapped.length) {
      p.label(o.doc === 'q' ? 'Quotation terms' : 'Other terms', 11.5, ty + 2.6);
      p.f('IR', 8.3);
      p.t(wrapped, 11.5, ty + 6.6);
      ty += 6.6 + wrapped.length * 3.8;
    }
    y = ty + 1.6;
  }

  /* cost breakdown */
  if (o.bd) {
    items.forEach((x) => {
      const need = 9 + x.lines.length * 4.1;
      if (y + need > 262) pageBreak();
      p.label('Cost breakdown: ' + x.name.slice(0, 60), L, y + 4.2);
      let ry = y + 8.4;
      x.lines.forEach((l) => {
        p.f('IR', 8, GREY);
        p.t(l[0], L, ry);
        p.f('IR', 8);
        p.t((l[1] < 0 ? '− ' : '') + inr2(Math.abs(l[1])), 92, ry, { align: 'right' });
        ry += 4.1;
      });
      p.f('IB', 8);
      p.t('Order before GST', L, ry);
      p.t(inr2(x.taxable), 92, ry, { align: 'right' });
      ry += 2.5;
      y = ry;
      p.hl(y);
    });
  }

  /* footer */
  if (y + 7.7 > 285) pageBreak();
  footer(p, y, B.line || B.name, [B.email, B.ph1, B.ph2].filter(Boolean).join('  ·  '), RR - 0.5);
  return doc;
}
