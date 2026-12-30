// Subtotal, discounts, charges, taxes and total, exactly as the backend calculated them.

import type { Quote } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import styles from './Order.module.css';

export function Totals({ totals, currency }: { totals: Omit<Quote, 'lines'>; currency: string }) {
  const row = (name: string, amount: string, className?: string) => (
    <div key={name} className={[styles.totalRow, className].filter(Boolean).join(' ')}>
      <dt>{name}</dt>
      <dd>{amount}</dd>
    </div>
  );

  return (
    <dl className={styles.totals}>
      {row('Subtotal', formatMoney(totals.subtotal, currency))}
      {totals.discounts.map((d) => row(d.name, `−${formatMoney(d.amount, currency)}`))}
      {totals.charges.map((c) => row(c.name, formatMoney(c.amount, currency)))}
      {totals.taxes.map((t) =>
        row(t.includedInPrices ? `${t.name} (included)` : t.name, formatMoney(t.amount, currency)),
      )}
      {row('Total', formatMoney(totals.total, currency), styles.grandTotal)}
    </dl>
  );
}
