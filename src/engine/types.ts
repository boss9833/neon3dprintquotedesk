/** A number as typed by a person: it may be a real number or an unfinished/junk string. */
export type Num = number | string;

export const MATERIALS = ['PLA', 'PETG', 'TPU', 'ABS', 'ASA', 'PC', 'PA / CF', 'Support'] as const;
export type Material = (typeof MATERIALS)[number];

export type PriceMode = 'fair' | 'r10' | 'r20' | 'r30' | 'manual';
export type DiscType = 'pct' | 'amt';
export type DocType = 'q' | 'pi' | 'inv';
export type Health = 'good' | 'thin' | 'cash' | 'loss';
export type Hsn = '3926' | '9989' | '998898';

export interface Filament {
  /** brand */
  b: string;
  /** name */
  n: string;
  /** material */
  t: string;
  /** spool price, ₹ incl. GST */
  p: Num;
  /** spool grams */
  sg: Num;
  /** grams on one full plate */
  g: Num;
  /** waste grams per plate */
  w: Num;
  /** colour, hex */
  c: string;
}

export interface AddOn {
  name: string;
  cost: Num;
  per: Num;
}

export interface Customer {
  name: string;
  company: string;
  phone: string;
  email: string;
  addr: string;
  gstin: string;
  state: string;
}

export interface ItemInfo {
  name: string;
  notes: string;
  spec: string;
  hsn: string;
}

export interface PriceSettings {
  mode: PriceMode;
  manual: Num;
  disc: Num;
  dt: DiscType;
}

export interface Job {
  cust: Customer;
  item: ItemInfo;
  qty: Num;
  pp: Num;
  ph: Num;
  pm: Num;
  prep: Num;
  fil: Filament[];
  setup: Num;
  handle: Num;
  post: Num;
  pack: Num;
  dh: Num;
  adds: AddOn[];
  pkg: Num;
  del: Num;
  price: PriceSettings;
}

export interface CatalogEntry {
  b: string;
  n: string;
  t: string;
  p: Num;
  /** spool grams (v2.1 name) */
  g: Num;
  src: string;
}

export interface Business {
  name: string;
  legal: string;
  prop: string;
  tag: string;
  addr: string;
  gstin: string;
  pan: string;
  msme: string;
  line: string;
  email: string;
  ph1: string;
  ph2: string;
  bank: string;
  acname: string;
  acno: string;
  ifsc: string;
  branch: string;
  upi: string;
}

export interface Numbering {
  qp: string;
  qn: number;
  pp: string;
  pn: number;
  ip: string;
  in: number;
  /** financial year the legacy qn/pn/in counters belong to */
  base: string;
  /** counters keyed by `${doc}|${fy}` */
  ctr: Record<string, number>;
}

export interface Config {
  printer: Num;
  resale: Num;
  life: Num;
  maint: Num;
  tariff: Num;
  fail: Num;
  labour: Num;
  drate: Num;
  round: Num;
  gst: Num;
  valid: Num;
  due: Num;
  /** hidden handling-and-overheads margin, % */
  oh: Num;
  pin: string;
  watts: Record<string, Num>;
  biz: Business;
  num: Numbering;
  pay: string;
  terms: string;
  cat: CatalogEntry[];
}

/** [label, rupees, help key] */
export type Line = [string, number, string];

export interface Result {
  q: number;
  pp: number;
  plates: number;
  full: number;
  rem: number;
  hrs: number;
  lmin: number;
  grams: number;
  kw: number;
  mph: number;
  lines: Line[];
  quoteLines: Line[];
  cost: number;
  cash: number;
  fairPiece: number;
  fairTotal: number;
  piece: number;
  gross: number;
  disc: number;
  taxable: number;
  health: Health;
}

export interface QuoteItem {
  name: string;
  notes: string;
  spec: string;
  hsn: string;
  uqc: string;
  mats: string;
  qty: number;
  rate: number;
  disc: number;
  taxable: number;
  hrs: number;
  plates: number;
  lines: [string, number][];
  job: Job;
}

export interface Basket {
  items: QuoteItem[];
  no?: string;
}

export interface SavedDoc {
  /** stable id (v3); older records fall back to `no` */
  id?: string;
  no: string;
  doc: DocType | 'draft';
  date: string;
  cust: string;
  items: QuoteItem[];
  grand: number;
  job: Job;
  basket?: Basket;
}

export interface TaxSplit {
  intra: boolean;
  cgst: number;
  sgst: number;
  igst: number;
  tax: number;
}

export interface Totals extends TaxSplit {
  gross: number;
  disc: number;
  taxable: number;
  exact: number;
  grand: number;
  round: number;
}
