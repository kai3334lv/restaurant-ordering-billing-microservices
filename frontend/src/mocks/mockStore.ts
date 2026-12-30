// What the pretend backend remembers, kept in browser storage.
import type {
  Bill,
  DishInput,
  Menu,
  MenuItem,
  Order,
  Payment,
  Settings,
  Staff,
  Table,
} from '../lib/api/schemas';

export interface BillRecord {
  payments: Payment[];
  refunds: Bill['refunds'];
  /** The orders that were paid for, once a payment has succeeded. */
  paidOrderIds: string[] | null;
  version: number;
}

export interface MockState {
  /** `rewardTo` is the Google account whose discount an order used. */
  orders: (Order & { sessionId: string; rewardTo?: string })[];
  /** Sign-in. Which account each number is locked to, and each account's number. */
  links: Record<string, { email: string; linkedAt: string }>;
  accounts: Record<string, { phone: string | null }>;
  /** What this browser has proved so far, and who it is signed in as. */
  signedIn: string | null;
  verifiedPhone: string | null;
  verifiedEmail: string | null;
  code: { phone: string; expiresAt: number } | null;
  bills: Record<string, BillRecord>;
  /** Idempotency keys already used: what was sent with each, and what it created. */
  keys: Record<string, { body: string; resultId: string }>;
  /** Added to every dish price, in paise. */
  priceRise: number;
  soldOut: string[];
  /** The owner's changes to the menu: whole new dishes, edits, removals and days off. */
  addedDishes: MenuItem[];
  editedDishes: Record<string, DishInput>;
  deletedDishes: string[];
  /** Dish ID to the date it was taken off the menu for. */
  offDays: Record<string, string>;
  addedCategories: Menu['categories'];
  /** Order ID to the time the owner last pressed "Hurry Up". */
  hurried: Record<string, string>;
  addedTables: Table[];
  removedTables: string[];
  settings: Partial<Settings>;
  staff: Staff[];
}

export const STORAGE_KEY = 'mock-backend';
const empty = (): MockState => ({
  orders: [],
  bills: {},
  keys: {},
  priceRise: 0,
  soldOut: [],
  addedDishes: [],
  editedDishes: {},
  deletedDishes: [],
  offDays: {},
  addedCategories: [],
  hurried: {},
  addedTables: [],
  removedTables: [],
  settings: {},
  staff: [],
  links: {},
  accounts: {},
  signedIn: null,
  verifiedPhone: null,
  verifiedEmail: null,
  code: null,
});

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

export const resetState = () => localStorage.removeItem(STORAGE_KEY);
