/**
 * Starting values for a new browser. Change them here, then build and deploy.
 * People can change all of these under Settings; "Restore starting values"
 * brings these back (document counters are kept).
 */
import { DEF_CAT } from './catalog';
import { clone } from './num';
import type { Config, Job } from './types';

export const SPECS = [
  '0.4 mm nozzle, 0.20 mm layer',
  '0.4 mm nozzle, 0.12 mm fine layer',
  '0.4 mm nozzle, 0.08 mm extra fine',
  '0.6 mm nozzle, 0.30 mm layer',
  '0.8 mm nozzle, 0.40 mm layer',
  '0.2 mm nozzle, 0.10 mm layer',
];

export const DEF: Config = {
  printer: 240000,
  resale: 20,
  life: 10000,
  maint: 6,
  tariff: 8.6,
  fail: 3,
  labour: 120,
  drate: 500,
  round: 1,
  gst: 18,
  valid: 7,
  due: 30,
  oh: 10,
  pin: '2026',
  watts: { PLA: 197, PETG: 150, TPU: 180, ABS: 350, ASA: 350, PC: 395, 'PA / CF': 400, Support: 197 },
  biz: {
    name: 'Neon Visuals',
    legal: 'NEON VISUALS',
    prop: 'VIKAS VISHWAKARMA (Proprietor)',
    tag: 'Crafted with intention. Remembered with pride.',
    addr: 'Room No 20, Vishwakarma Rahiwashi Sangh, Jogeshwari Vikhroli Link Road, Near SEEPZ Quarters, Andheri East, Mumbai, Maharashtra 400093, India',
    gstin: '27BZSPV5411Q1ZA',
    pan: 'BZSPV5411Q',
    msme: 'UDYAM-MH-18-0340367',
    line: 'Neon Print, a product of Neon Visuals',
    email: 'contact@neonvisuals.in',
    ph1: '+91 98334 50699',
    ph2: '+91 90194 09590',
    bank: 'IDFC FIRST',
    acname: 'NEON VISUALS',
    acno: '89833450699',
    ifsc: 'IDFB0040178',
    branch: 'MUMBAI - ANDHERI TELI GALI BRANCH',
    upi: '9833450699-2@axl',
  },
  num: { qp: 'NV/Q/', qn: 1, pp: 'NV/PI/', pn: 1, ip: 'NV/', in: 14, base: '26-27', ctr: {} },
  pay: 'Please quote the document number on all payments.',
  terms:
    '50% advance to confirm the order, balance before delivery.\nColours can vary slightly between filament batches.\nLead time starts once the design is approved.',
  cat: DEF_CAT,
};

export const SAMPLE: Job = {
  cust: { name: 'Sample customer', company: '', phone: '', email: '', addr: 'Bengaluru', gstin: '', state: '29' },
  item: {
    name: 'NFC keychain tag, two colours, 50 x 30 mm',
    notes: 'Black body, white logo, NTAG213 chip fitted',
    spec: SPECS[0],
    hsn: '3926',
  },
  qty: 100,
  pp: 25,
  ph: 3,
  pm: 20,
  prep: 6,
  fil: [
    { b: 'Bambu Lab', n: 'PLA Basic', t: 'PLA', p: 1250, sg: 1000, g: 150, w: 0, c: '#1d2126' },
    { b: 'eSUN', n: 'PLA+', t: 'PLA', p: 1299, sg: 1000, g: 50, w: 12, c: '#f2f2ee' },
  ],
  setup: 15,
  handle: 4,
  post: 0.5,
  pack: 0.3,
  dh: 0,
  adds: [
    { name: 'NFC tag NTAG213', cost: 15, per: 1 },
    { name: 'Key ring', cost: 3, per: 1 },
  ],
  pkg: 3,
  del: 0,
  price: { mode: 'fair', manual: '', disc: 0, dt: 'pct' },
};

export const BLANK_FIL = { b: 'Bambu Lab', n: 'PLA Basic', t: 'PLA', p: 1250, sg: 1000, g: 0, w: 0, c: '#1d2126' };

export const BLANK: Job = {
  cust: { name: '', company: '', phone: '', email: '', addr: '', gstin: '', state: '29' },
  item: { name: '', notes: '', spec: SPECS[0], hsn: '3926' },
  qty: 1,
  pp: 1,
  ph: 1,
  pm: 0,
  prep: 6,
  fil: [clone(BLANK_FIL)],
  setup: 10,
  handle: 4,
  post: 0,
  pack: 0.3,
  dh: 0,
  adds: [],
  pkg: 0,
  del: 0,
  price: { mode: 'fair', manual: '', disc: 0, dt: 'pct' },
};

/** Default quantities on the price list. */
export const TIERS = [1, 5, 10, 25, 50, 100, 250, 500];

export const newDefaults = (): Config => clone(DEF);
