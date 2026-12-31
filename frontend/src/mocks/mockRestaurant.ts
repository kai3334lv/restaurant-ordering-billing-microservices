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

/** A table as it is stored. How busy it is gets worked out when the list is asked for. */
type StoredTable = Omit<Table, 'status'>;

/** T01 to T08. T04 keeps the short address `/t/demo`, which is the one to type by hand. */
const sampleTables: StoredTable[] = Array.from({ length: 8 }, (_, index) => {
  const id = `t0${index + 1}`;
  return { id, label: id.toUpperCase(), token: id === 't04' ? 'demo' : `demo-${id}` };
});

export function tables(): StoredTable[] {
  const { addedTables, removedTables, tableChanges } = readState();
  const asNow = (list: StoredTable[]) =>
    list
      .filter((table) => !removedTables.includes(table.id))
      .map((table) => ({ ...table, ...tableChanges[table.id] }));
  const sample = asNow(sampleTables);
  // A table added by hand before the sample had this many would otherwise show twice.
  const names = new Set(sample.map((table) => table.label));
  return [...sample, ...asNow(addedTables).filter((table) => !names.has(table.label))];
}

// By ID, so that a table keeps its orders when it gets a new name or code.
const sessionOf = (table: StoredTable) =>
  table.id === 't04' ? 'session-demo' : `session-${table.id}`;

function tableStatus(table: StoredTable): Table['status'] {
  const sessionId = sessionOf(table);
  const { orders, hurried, hurrySeen } = readState();
  const theirs = orders.filter((order) => order.sessionId === sessionId);
  const open = theirs.filter((order) => !['SERVED', 'CANCELLED'].includes(order.status));
  const owing = listBills(sessionId).bills.filter(
    (bill) => bill.status === 'UNPAID' || bill.status === 'PENDING',
  );
  const servedUnpaid = theirs.some(
    (order) => order.status === 'SERVED' && owing.some((bill) => bill.orderIds.includes(order.id)),
  );
  const stillWaiting = open.some(
    (order) => order.id in hurried && hurrySeen[order.id] !== hurried[order.id],
  );
  if (servedUnpaid || stillWaiting) return 'NEEDS_ATTENTION';
  return open.length > 0 || owing.length > 0 ? 'IN_USE' : 'FREE';
}

/** The tables as the dashboard sees them. */
export const ownerTables = (): Table[] =>
  tables().map((table) => ({ ...table, status: tableStatus(table) }));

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

/** A name that can be used: not empty, not long, and not another table's. */
function freeLabel(value: unknown, tableId?: string) {
  const label = typeof value === 'string' ? value.trim() : '';
  if (!label || label.length > 10) throw new Refusal(400, 'VALIDATION_FAILED');
  const taken = tables().some(
    (table) => table.id !== tableId && table.label.toLowerCase() === label.toLowerCase(),
  );
  if (taken) throw new Refusal(409, 'TABLE_EXISTS');
  return label;
}

function theTable(tableId: string) {
  const table = tables().find((candidate) => candidate.id === tableId);
  if (!table) throw new Refusal(404, 'NOT_FOUND');
  return table;
}

const changeTable = (tableId: string, change: { label?: string; token?: string }) =>
  changeState((state) => {
    state.tableChanges[tableId] = { ...state.tableChanges[tableId], ...change };
  });

export function createTable(value: unknown): void {
  const label = freeLabel(value);
  // Long and random, so that one table's address cannot be guessed from another's.
  const table = { id: `table-${randomId()}`, label, token: randomId() };
  changeState((state) => void state.addedTables.push(table));
}

export function renameTable(tableId: string, value: unknown): void {
  theTable(tableId);
  changeTable(tableId, { label: freeLabel(value, tableId) });
}

export function newTableCode(tableId: string): void {
  theTable(tableId);
  changeTable(tableId, { token: randomId() });
}

export function removeTable(tableId: string): void {
  const table = theTable(tableId);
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
