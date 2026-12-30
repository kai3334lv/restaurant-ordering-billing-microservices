import { describe, expect, it } from 'vitest';
import { formatMoney } from './money';

describe('formatMoney', () => {
  it('shows paise as rupees', () => {
    expect(formatMoney(22050, 'INR')).toBe('₹220.50');
  });

  it('uses Indian digit grouping', () => {
    expect(formatMoney(12345600, 'INR')).toBe('₹1,23,456.00');
  });

  it('respects currencies without a smaller unit', () => {
    expect(formatMoney(500, 'JPY')).toContain('500');
  });
});
