import { describe, expect, it } from 'vitest';
import { editCatalog, groupCatalog, priceLinks, rate } from './catalog';
import { DEF, SAMPLE } from './defaults';
import { hasUnprintable } from './fontcheck';
import { HELP } from './help';
import { clone } from './num';
import { exportSettings, importSettings, mergeCfg, restoreDefaults } from './settings';
import { quoteText } from './whatsapp';
import { compute, snapshot } from './pricing';

describe('settings export and import', () => {
  it('export never contains the PIN or the overheads percentage', () => {
    const c = clone(DEF);
    c.pin = '9911';
    c.oh = 17;
    const txt = exportSettings(c);
    const v = JSON.parse(txt);
    expect(v.np3).toBe(1);
    expect('pin' in v.cfg).toBe(false);
    expect('oh' in v.cfg).toBe(false);
    expect(txt).not.toContain('9911');
  });
  it('import keeps the local PIN, overheads and counters', () => {
    const mine = clone(DEF);
    mine.pin = '4444';
    mine.oh = 12;
    mine.num.ctr = { 'inv|26-27': 30 };
    const theirs = clone(DEF);
    theirs.labour = 150;
    theirs.num.ctr = { 'inv|26-27': 2 };
    const pasted = JSON.parse(exportSettings(theirs));
    pasted.cfg.pin = '0000';
    pasted.cfg.oh = 1;
    const r = importSettings(JSON.stringify(pasted), mine);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.cfg.labour).toBe(150);
    expect(r.cfg.pin).toBe('4444');
    expect(r.cfg.oh).toBe(12);
    expect(r.cfg.num.ctr['inv|26-27']).toBe(30);
  });
  it("accepts v2.1's np2 format", () => {
    const r = importSettings(JSON.stringify({ np2: 1, cfg: { labour: 99, biz: { name: 'X' } } }), DEF);
    expect(r.ok && r.cfg.labour).toBe(99);
    expect(r.ok && r.cfg.biz.name).toBe('X');
    expect(r.ok && r.cfg.biz.gstin).toBe(DEF.biz.gstin);
  });
  it('rejects junk', () => {
    for (const junk of ['', 'hello', '{}', '[]', '{"np3":2,"cfg":{}}', '{"np3":1}', '{"np3":1,"cfg":[1]}', 'null'])
      expect(importSettings(junk, DEF).ok).toBe(false);
  });
  it('merge falls back to defaults for corrupt data and deep-merges', () => {
    expect(mergeCfg('garbage')).toEqual(DEF);
    expect(mergeCfg(null)).toEqual(DEF);
    const m = mergeCfg({ watts: { PLA: 200 }, biz: { email: 'a@b.c' }, num: { in: 40 }, cat: 'x', labour: 140 });
    expect(m.watts.PETG).toBe(150);
    expect(m.watts.PLA).toBe(200);
    expect(m.biz.email).toBe('a@b.c');
    expect(m.biz.upi).toBe(DEF.biz.upi);
    expect(m.num.in).toBe(40);
    expect(m.num.qp).toBe('NV/Q/');
    expect(m.cat).toHaveLength(DEF.cat.length);
    expect(m.labour).toBe(140);
  });
  it('restore keeps counters', () => {
    const c = clone(DEF);
    c.labour = 1;
    c.num.ctr = { 'q|26-27': 9 };
    const r = restoreDefaults(c);
    expect(r.labour).toBe(120);
    expect(r.num.ctr['q|26-27']).toBe(9);
  });
});

describe('catalog', () => {
  it('rate per kg', () => {
    expect(rate({ p: 600, sg: 500 })).toBe(1200);
    expect(rate({ p: 1250, sg: '' })).toBe(1250);
    expect(rate({ p: -5, sg: 1000 })).toBe(0);
  });
  it('search groups by brand', () => {
    const g = groupCatalog(DEF.cat, 'esun');
    expect(g).toHaveLength(1);
    expect(g[0].brand).toBe('eSUN');
    expect(g[0].rows.map((r) => r.x.n)).toEqual(['PLA+', 'PETG', 'ABS+']);
    expect(groupCatalog(DEF.cat, 'esun pla')[0].rows).toHaveLength(1);
  });
  it('editing a price marks only that row as your price', () => {
    const next = editCatalog(DEF.cat, 3, { p: 1100 });
    expect(next[3].src).toBe('your price');
    expect(next.filter((_x, i) => i !== 3).map((x) => x.src)).toEqual(
      DEF.cat.filter((_, i) => i !== 3).map((x) => x.src),
    );
    expect(editCatalog(DEF.cat, 3, { n: 'PLA Plus' })[3].src).toBe('robu.in');
  });
  it('store links', () => {
    const l = priceLinks({ b: 'eSUN', n: 'PLA+' });
    expect(l.amazon).toBe('https://www.amazon.in/s?k=eSUN%20PLA%2B%201.75mm%20filament');
    expect(l.robu).toBe('https://robu.in/?s=eSUN%20PLA%2B%201.75mm%20filament&post_type=product');
  });
});

describe('texts', () => {
  it('help texts are real explanations and never mention the overheads percentage', () => {
    for (const [k, h] of Object.entries(HELP)) {
      expect(h.text.length, k).toBeGreaterThanOrEqual(20);
    }
    expect(HELP.oh.text).not.toMatch(/\d+\s*%/);
  });
  it('WhatsApp text', () => {
    const R = compute(SAMPLE, DEF);
    const t = quoteText([snapshot(SAMPLE, R)], SAMPLE.cust, DEF);
    expect(t).toBe(
      [
        '*Neon Visuals | Neon Print quotation*',
        'For: Sample customer',
        '1. NFC keychain tag, two colours, 50 x 30 mm (Bambu Lab PLA Basic + eSUN PLA+)',
        '   100 pcs x ₹42 = ₹4,200',
        'Taxable value: ₹4,200.00',
        'GST 18%: ₹756.00',
        '*Grand total: ₹4,956*',
        'Valid for 7 days.',
      ].join('\n'),
    );
    expect(t).not.toContain('10%');
  });
  it('font coverage check', () => {
    expect(hasUnprintable('Sample customer, ₹ 4,956 — “ok” • …')).toBe(false);
    expect(hasUnprintable('ಕನ್ನಡ ಗ್ರಾಹಕ')).toBe(true);
    expect(hasUnprintable('हिंदी')).toBe(true);
  });
});
