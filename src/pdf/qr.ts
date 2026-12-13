import qrcode from 'qrcode-generator';

export interface Qr {
  size: number;
  isDark(r: number, c: number): boolean;
}

/** UPI payment link: upi://pay?pa=<upi>&pn=<brand>&am=<grand>&cu=INR&tn=<doc no> */
export function upiLink(upi: string, brand: string, grand: number, docNo: string): string {
  const amt = grand.toFixed(2).replace(/\.00$/, '');
  return `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(brand || 'Neon Visuals')}&am=${amt}&cu=INR&tn=${encodeURIComponent(docNo)}`;
}

/** QR code, error correction M. */
export function makeQr(text: string): Qr {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return { size: q.getModuleCount(), isDark: (r, c) => q.isDark(r, c) };
}
