/** Rupees as somebody types them, such as "220" or "220.50", in paise. 0 if that is not an amount. */
export const toPaise = (typed: string) =>
  /^\d{1,6}(\.\d{1,2})?$/.test(typed.trim()) ? Math.round(Number(typed) * 100) : 0;

/** Formats an amount given in the currency's smallest unit (paise for INR). Display only. */
export function formatMoney(amount: number, currency: string): string {
  const format = new Intl.NumberFormat('en-IN', { style: 'currency', currency });
  const decimals = format.resolvedOptions().maximumFractionDigits ?? 2;
  return format.format(amount / 10 ** decimals);
}
