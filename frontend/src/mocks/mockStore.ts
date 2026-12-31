// What the pretend backend remembers, kept in browser storage.
import type {
  Bill,
  Device,
  DeviceKind,
  DishInput,
  Menu,
  MenuItem,
  Order,
  OrderStatus,
  Payment,
  Settings,
  Staff,
  Table,
} from '../lib/api/schemas';

export interface BillRecord {
  payments: Payment[];
  refunds: (Bill['refunds'][number] & { reason?: string | null })[];
  /** The orders that were paid for, once a payment has succeeded. */
  paidOrderIds: string[] | null;
  version: number;
}

/** A paid bill, as much of it as the sales report needs. */
export interface PastSale {
  paidAt: string;
  total: number;
  lines: { name: string; quantity: number }[];
}

export interface MockState {
  /** Invented sales from earlier days, added by a test control. Only the report reads them. */
  pastSales: PastSale[];
  /** `rewardTo` is the Google account whose discount an order used. */
  orders: (Order & { sessionId: string; rewardTo?: string })[];
  /** Sign-in. Which account each number is locked to, and each account's number. */
  links: Record<string, { email: string; linkedAt: string }>;
  accounts: Record<string, { phone: string | null }>;
  /** What this browser has proved so far, and who it is signed in as. */
  signedIn: string | null;
  verifiedPhone: string | null;
  verifiedEmail: string | null;
  code: { phone: string; value: string; expiresAt: number } | null;
  /** How many codes have been sent, to pick the next sample one. */
  codesSent: number;
  bills: Record<string, BillRecord>;
  /** Idempotency keys already used: what was sent with each, and what it created. */
  keys: Record<string, { body: string; resultId: string }>;
  /** Added to every dish price, in paise. */
  priceRise: number;
  /** Dishes the kitchen has marked sold out (false) or back in stock (true). */
  stock: Record<string, boolean>;
  /** The kitchen's last step on each order, so that a wrong tap can be undone. */
  lastStep: Record<string, { from: OrderStatus; to: OrderStatus; at: number }>;
  /** Order ID to when it became ready. The TV does not show it for ever. */
  readyAt: Record<string, number>;
  /** Order ID to the "Hurry Up" time that the kitchen has seen. */
  hurrySeen: Record<string, string>;
  /** The owner's changes to the menu: whole new dishes, edits, removals and days off. */
  addedDishes: MenuItem[];
  editedDishes: Record<string, DishInput>;
  deletedDishes: string[];
  /** Dish ID to the date it was taken off the menu for. */
  offDays: Record<string, string>;
  addedCategories: Menu['categories'];
  /** Order ID to the time the owner last pressed "Hurry Up". */
  hurried: Record<string, string>;
  addedTables: Omit<Table, 'status'>[];
  removedTables: string[];
  /** Table ID to its new name or new QR code. */
  tableChanges: Record<string, { label?: string; token?: string }>;
  settings: Partial<Settings>;
  /** Restaurants the administrator added, and the IDs of those switched off. */
  addedRestaurants: { id: string; name: string; ownerEmail: string }[];
  restaurantsOff: string[];
  staff: Staff[];
  /** The owner or manager signed in on this browser. */
  staffEmail: string | null;
  /** Paired kitchen screens and TVs, and which of them this browser is. */
  devices: Device[];
  thisDevice: Partial<Record<DeviceKind, string>>;
  pairingCodes: Partial<Record<DeviceKind, { code: string; expiresAt: number }>>;
  wrongTries: { count: number; lockedUntil: number };
}

export const STORAGE_KEY = 'mock-backend';
const empty = (): MockState => ({
  orders: [],
  bills: {},
  keys: {},
  priceRise: 0,
  stock: {},
  lastStep: {},
  hurrySeen: {},
  readyAt: {},
  addedDishes: [],
  editedDishes: {},
  deletedDishes: [],
  offDays: {},
  addedCategories: [],
  hurried: {},
  addedTables: [],
  removedTables: [],
  tableChanges: {},
  settings: {},
  addedRestaurants: [],
  restaurantsOff: [],
  staff: [],
  pastSales: [],
  staffEmail: null,
  devices: [],
  thisDevice: {},
  pairingCodes: {},
  wrongTries: { count: 0, lockedUntil: 0 },
  links: {},
  accounts: {},
  signedIn: null,
  verifiedPhone: null,
  verifiedEmail: null,
  code: null,
  codesSent: 0,
});

export function readState(): MockState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return empty();
    const state = { ...empty(), ...(JSON.parse(saved) as Partial<MockState>) };
    // Orders turned down before "rejected" was dropped are kept as cancelled ones.
    state.orders = state.orders.map((order) =>
      (order.status as string) === 'REJECTED' ? { ...order, status: 'CANCELLED' } : order,
    );
    return state;
  } catch {
    return empty();
  }
}

export function changeState(change: (state: MockState) => void): void {
  const state = readState();
  change(state);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

/** The one sample restaurant that has tables, a menu and screens. */
export const SAMPLE_RESTAURANT_ID = 'sample';
export const sampleIsOff = () => readState().restaurantsOff.includes(SAMPLE_RESTAURANT_ID);

export const resetState = () => localStorage.removeItem(STORAGE_KEY);
