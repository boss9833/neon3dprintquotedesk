import { describe, expect, it } from 'vitest';
import { amountWords, words } from './words';

describe('amount in words (Indian system)', () => {
  it('whole numbers', () => {
    expect([0, 1, 15, 100, 101, 1000, 100000, 66021].map(words)).toEqual([
      'Zero',
      'One',
      'Fifteen',
      'One Hundred',
      'One Hundred One',
      'One Thousand',
      'One Lakh',
      'Sixty Six Thousand Twenty One',
    ]);
    expect(words(12345678)).toBe('One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight');
  });
  it('rupees and paise', () => {
    expect(amountWords(10.5)).toBe('Rupees Ten and Fifty Paise Only');
    expect(amountWords(66021)).toBe('Rupees Sixty Six Thousand Twenty One Only');
    expect(amountWords(0)).toBe('Rupees Zero Only');
    expect(amountWords(1.999)).toBe('Rupees Two Only');
    expect(amountWords(NaN)).toBe('Rupees Zero Only');
  });
});
