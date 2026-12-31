// Sales for the last seven days: money received and what sold most, day by day. The backend does
// the sums; this only shows them.

import { EmptyState } from '../../design-system';
import { getSales } from '../../lib/api/owner';
import type { DishCount } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { Loaded, useOwnerData } from './common';
import styles from './Owner.module.css';

const listed = (dishes: DishCount[]) =>
  dishes.map((dish) => `${dish.name} × ${dish.quantity}`).join(', ');

/** "Today", "Yesterday" or a date such as "Tue 29 Dec". */
function dayName(date: string): string {
  const [year = 0, month = 1, number = 1] = date.split('-').map(Number);
  const day = new Date(year, month - 1, number);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const back = Math.round((today.getTime() - day.getTime()) / 86_400_000);
  if (back === 0) return 'Today';
  if (back === 1) return 'Yesterday';
  return day.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

export function SalesTab({ currency }: { currency: string }) {
  const query = useOwnerData('sales', getSales);
  const money = (amount: number) => formatMoney(amount, currency);

  return (
    <Loaded query={query}>
      {(report) => {
        if (report.bills === 0) return <EmptyState title="No sales in the last 7 days" />;
        const best = Math.max(...report.days.map((day) => day.received));

        return (
          <>
            <dl className={styles.figures}>
              <div>
                <dt className={styles.muted}>Last 7 days</dt>
                <dd className={styles.figure}>{money(report.received)}</dd>
              </div>
              <div>
                <dt className={styles.muted}>Paid bills</dt>
                <dd className={styles.figure}>{report.bills}</dd>
              </div>
            </dl>
            <p>
              <strong>Best sellers:</strong> {listed(report.dishes)}
            </p>
            <ul className={styles.list} aria-label="Sales by day">
              {report.days.map((day) => (
                <li key={day.date} className={styles.day}>
                  <p className={styles.dayHead}>
                    <span>{dayName(day.date)}</span>
                    <span>{money(day.received)}</span>
                  </p>
                  {/* The amount above says it; the bar is only for comparing at a glance. */}
                  <div
                    className={styles.bar}
                    style={{ width: `${(day.received / best) * 100}%` }}
                    aria-hidden="true"
                  />
                  <p className={styles.muted}>
                    {day.bills === 0
                      ? 'Nothing sold'
                      : `${day.bills} ${day.bills === 1 ? 'bill' : 'bills'} · ${listed(day.dishes)}`}
                  </p>
                </li>
              ))}
            </ul>
            <p className={styles.muted}>
              Counts paid bills on the day they were paid, less anything refunded.
            </p>
          </>
        );
      }}
    </Loaded>
  );
}
