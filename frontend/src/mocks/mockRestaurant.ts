// The pretend restaurant: its tables, settings and staff, as the owner last left them.
import {
  settingsSchema,
  staffSchema,
  type Settings,
  type Staff,
  type Table,
} from '../lib/api/schemas';
import { randomId } from '../shared/randomId';
import { listBills } from './mockBills';
import type { Visit } from './mockOrders';
import { Refusal } from './mockRefusal';
import { changeState, readState } from './mockStore';
import { sampleRestaurant } from './sampleData';

/** T01 to T08. T04 keeps the short address `/t/demo`, which is the one to type by hand. */
const sampleTables: Table[] = Array.from({ length: 8 }, (_, index) => {
  const id = `t0${index + 1}`;
  return { id, label: id.toUpperCase(), token: id === 't04' ? 'demo' : `demo-${id}` };
});

export function tables(): Table[] {
  const { addedTables, removedTables } = readState();
  const there = (table: Table) => !removedTables.includes(table.id);
  const sample = sampleTables.filter(there);
  // A table added by hand before the sample had this many would otherwise show twice.
  const names = new Set(sample.map((table) => table.label));
  return [...sample, ...addedTables.filter((table) => there(table) && !names.has(table.label))];
}

const sessionOf = (table: Table) =>
  table.token === 'demo' ? 'session-demo' : `session-${table.id}`;

/** The restaurant as the customer pages see it. */
export const restaurant = () => ({
  cookingMinutes: 15,
  ...sampleRestaurant,
  ...readState().settings,
});

/** `demo-closed` is a second code for trying out a restaurant that is not taking orders. */
export function visitFor(tableToken: string): Visit | undefined {
  if (tableToken === 'demo-closed') {
    return { sessionId: 'session-closed', tableLabel: 'T04', acceptingOrders: false };
  }
  const table = tables().find((candidate) => candidate.token === tableToken);
  return (
    table && {
      sessionId: sessionOf(table),
      tableLabel: table.label,
      acceptingOrders: restaurant().acceptingOrders,
    }
  );
}

export function visitById(sessionId: string): Visit | undefined {
  return ['demo-closed', ...tables().map((table) => table.token)]
    .map(visitFor)
    .find((visit) => visit?.sessionId === sessionId);
}

export function createTable(value: unknown): void {
  const label = typeof value === 'string' ? value.trim() : '';
  const taken = tables().some((table) => table.label.toLowerCase() === label.toLowerCase());
  if (!label || label.length > 10) throw new Refusal(400, 'VALIDATION_FAILED');
  if (taken) throw new Refusal(409, 'TABLE_EXISTS');
  // Long and random, so that one table's address cannot be guessed from another's.
  const table = { id: `table-${randomId()}`, label, token: randomId() };
  changeState((state) => void state.addedTables.push(table));
}

export function removeTable(tableId: string): void {
  const table = tables().find((candidate) => candidate.id === tableId);
  if (!table) throw new Refusal(404, 'NOT_FOUND');
  const owing = listBills(sessionOf(table)).bills.some(
    (bill) => bill.status === 'UNPAID' || bill.status === 'PENDING',
  );
  if (owing) throw new Refusal(409, 'TABLE_IN_USE');
  changeState((state) => void state.removedTables.push(tableId));
}

export function settings(): Settings {
  // Only what the owner can change.
  const all = restaurant();
  return {
    name: all.name,
    logoUrl: all.logoUrl,
    address: all.address,
    openingHours: all.openingHours,
    cookingMinutes: all.cookingMinutes,
    acceptingOrders: all.acceptingOrders,
    instagramUrl: all.instagramUrl,
    googleReviewUrl: all.googleReviewUrl,
  };
}

export function saveSettings(body: unknown): void {
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) throw new Refusal(400, 'VALIDATION_FAILED');
  changeState((state) => void (state.settings = parsed.data));
}

export const staff = (): Staff[] => readState().staff;

export function createStaff(body: unknown): void {
  const parsed = staffSchema.omit({ id: true }).safeParse(body);
  if (!parsed.success) throw new Refusal(400, 'VALIDATION_FAILED');
  changeState((state) => void state.staff.push({ id: `staff-${randomId()}`, ...parsed.data }));
}

export function removeStaff(staffId: string): void {
  changeState((state) => void (state.staff = state.staff.filter((one) => one.id !== staffId)));
}
