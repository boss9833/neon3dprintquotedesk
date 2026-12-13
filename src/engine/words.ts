const A = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const B = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

const two = (x: number): string => (x < 20 ? A[x] : B[Math.floor(x / 10)] + (x % 10 ? ' ' + A[x % 10] : ''));
const three = (x: number): string =>
  x >= 100 ? A[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + two(x % 100) : '') : two(x);

/** Whole number in words, Indian system (lakh, crore). */
export function words(input: number): string {
  let n = Math.floor(Number.isFinite(input) ? Math.abs(input) : 0);
  if (!n) return 'Zero';
  const o: string[] = [];
  const cr = Math.floor(n / 1e7);
  n %= 1e7;
  const l = Math.floor(n / 1e5);
  n %= 1e5;
  const th = Math.floor(n / 1000);
  n %= 1000;
  if (cr) o.push((cr > 999 ? words(cr) : three(cr)) + ' Crore');
  if (l) o.push(two(l) + ' Lakh');
  if (th) o.push(two(th) + ' Thousand');
  if (n) o.push(three(n));
  return o.join(' ');
}

/** "Rupees Ten and Fifty Paise Only". */
export function amountWords(v: number): string {
  const x = Number.isFinite(v) ? Math.max(0, v) : 0;
  let r = Math.floor(x);
  let p = Math.round((x - r) * 100);
  if (p === 100) {
    r += 1;
    p = 0;
  }
  return `Rupees ${words(r)}${p ? ' and ' + words(p) + ' Paise' : ''} Only`;
}
