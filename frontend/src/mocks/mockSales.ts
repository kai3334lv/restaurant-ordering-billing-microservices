// The pretend sales report. A real backend works it out from its own records of paid bills.
import type { DishCount, SalesReport } from '../lib/api/schemas';
import { listBills } from './mockBills';
import { changeState, readState, type PastSale } from './mockStore';
import { sampleMenu } from './sampleData';

const DAYS = 7;
const TOP = 3;

/** A date as the restaurant would write it, such as 2026-12-31. */
function day(time: Date): string {
  const two = (number: number) => String(number).padStart(2, '0');
  return `${time.getFullYear()}-${two(time.getMonth() + 1)}-${two(time.getDate())}`;
}

const daysAgo = (count: number) => {
  const time = new Date();
  time.setDate(time.getDate() - count);
  return time;
};

/** Each paid bill: when it was paid, what is left after refunds, and what was on it. */
function paidBills(): PastSale[] {
  const sessions = new Set(readState().orders.map((order) => order.sessionId));
  return [...sessions]
    .flatMap((sessionId) => listBills(sessionId).bills)
    .flatMap((bill) => {
      const paidAt = bill.payments.find((payment) => payment.status === 'SUCCEEDED')?.paidAt;
      const refunded = bill.refunds
        .filter((refund) => refund.status === 'SUCCEEDED')
        .reduce((sum, refund) => sum + refund.amount, 0);
      // A bill that has been given back in full was not a sale.
      if (!paidAt || refunded >= bill.total) return [];
      return { paidAt, total: bill.total - refunded, lines: bill.lines };
    });
}

function summary(sales: PastSale[]) {
  const sold = new Map<string, number>();
  for (const line of sales.flatMap((sale) => sale.lines)) {
    sold.set(line.name, (sold.get(line.name) ?? 0) + line.quantity);
  }
  const dishes: DishCount[] = [...sold]
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
    .slice(0, TOP);
  return {
    received: sales.reduce((sum, sale) => sum + sale.total, 0),
    bills: sales.length,
    dishes,
  };
}

export function salesReport(): SalesReport {
  const sales = [...paidBills(), ...readState().pastSales];
  const dates = Array.from({ length: DAYS }, (_, count) => day(daysAgo(count)));
  const on = (date: string) => sales.filter((sale) => day(new Date(sale.paidAt)) === date);

  return {
    days: dates.map((date) => ({ date, ...summary(on(date)) })),
    ...summary(dates.flatMap(on)),
  };
}

/** For the test controls: invented sales on the six days before today. */
export function addPastSales(): string {
  /** How many bills each day had, from yesterday backwards. */
  const busy = [5, 8, 3, 4, 2, 6];
  const past = busy.flatMap((bills, index) =>
    Array.from({ length: bills }, (_, bill) => {
      // Picked by position, so that the sample report is the same every time.
      const picks = [
        sampleMenu.items[(index + bill) % 4]!,
        sampleMenu.items[(index * 3 + bill * 2) % 9]!,
      ];
      const lines = picks.map((dish, line) => ({ name: dish.name, quantity: line ? 1 : 2 }));
      const total = picks.reduce((sum, dish, line) => sum + dish.price * (line ? 1 : 2), 0);
      return { paidAt: daysAgo(index + 1).toISOString(), total, lines };
    }),
  );
  changeState((state) => void (state.pastSales = past));
  return 'Six days of sample sales added.';
}
