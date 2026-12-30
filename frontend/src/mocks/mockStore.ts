// What the pretend backend remembers, kept in browser storage.
import type { Order } from '../lib/api/schemas';

export interface MockState {
  orders: (Order & { sessionId: string })[];
  /** Idempotency keys already used: what was sent with each, and the order it made. */
  keys: Record<string, { body: string; orderId: string }>;
  /** Added to every dish price, in paise. */
  priceRise: number;
  soldOut: string[];
}

const STORAGE_KEY = 'mock-backend';
const empty = (): MockState => ({ orders: [], keys: {}, priceRise: 0, soldOut: [] });

export function readState(): MockState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...empty(), ...(JSON.parse(saved) as Partial<MockState>) } : empty();
  } catch {
    return empty();
  }
}

export function changeState(change: (state: MockState) => void): void {
  const state = readState();
  change(state);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/** The test buttons. They imitate the restaurant changing its menu while a customer orders. */
export const testControls = {
  raisePrices: () => changeState((state) => void (state.priceRise += 1000)),
  sellOutPaneerTikka: () => changeState((state) => void state.soldOut.push('paneer-tikka')),
  reset: () => localStorage.removeItem(STORAGE_KEY),
};
