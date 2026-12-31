// Owner API calls. Only proposed: see docs/customer-api-proposal.md. The backend must check who is
// signed in on every one of them; see staffAuth.ts.
import { z } from '../zod';
import { ApiError } from './errors';
import { apiRequest } from './index';
import {
  deviceSchema,
  ownerBillSchema,
  ownerMenuSchema,
  ownerOrderSchema,
  pairingCodeSchema,
  salesReportSchema,
  settingsSchema,
  staffSchema,
  tableSchema,
  type DeviceKind,
  type DishInput,
  type RefundRequest,
  type Settings,
  type StaffRole,
} from './schemas';

async function read<T>(schema: z.ZodType<T>, path: string, signal?: AbortSignal): Promise<T> {
  const result = schema.safeParse(await apiRequest(`/v1/owner/${path}`, { signal }));
  if (!result.success) throw new ApiError('invalid-response', { cause: result.error });
  return result.data;
}

/** A change. The screen loads the list again afterwards, so the reply is not needed. */
async function send(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  headers?: Record<string, string>,
) {
  await apiRequest(`/v1/owner/${path}`, { method, body, ...(headers && { headers }) });
}

const id = encodeURIComponent;

export const getOwnerOrders = (signal?: AbortSignal) =>
  read(z.object({ orders: z.array(ownerOrderSchema) }), 'orders', signal);
/** Tells the kitchen the table is waiting. The order's progress does not change. */
export const hurryOrder = (orderId: string) => send('POST', `orders/${id(orderId)}/hurry`);
/** Sends the order on to the kitchen and the TV. */
export const acceptOwnerOrder = (orderId: string, expectedVersion: number) =>
  send('POST', `orders/${id(orderId)}/accept`, { expectedVersion });
export const cancelOwnerOrder = (orderId: string, expectedVersion: number) =>
  send('POST', `orders/${id(orderId)}/cancel`, { expectedVersion });

export const getOwnerBills = (signal?: AbortSignal) =>
  read(z.object({ bills: z.array(ownerBillSchema) }), 'bills', signal);
/** Staff received the money: cash, or a UPI or card payment they checked themselves. */
export const markBillPaid = (billId: string) => send('POST', `bills/${id(billId)}/collect`);
/** Gives back all or part of a paid bill. The same key never pays twice. */
export const refundBill = (billId: string, refund: RefundRequest, idempotencyKey: string) =>
  send('POST', `bills/${id(billId)}/refund`, refund, { 'Idempotency-Key': idempotencyKey });
/** Starts a UPI payment at the counter. Its link then arrives with the bill, to draw as a QR. */
export const startCounterUpi = (billId: string) => send('POST', `bills/${id(billId)}/upi`);

/** The last seven days. */
export const getSales = (signal?: AbortSignal) => read(salesReportSchema, 'reports/sales', signal);

export const getOwnerMenu = (signal?: AbortSignal) => read(ownerMenuSchema, 'menu', signal);
export async function addCategory(name: string) {
  const data = await apiRequest('/v1/owner/categories', { method: 'POST', body: { name } });
  return ownerMenuSchema.shape.categories.element.parse(data);
}
export const addDish = (dish: DishInput) => send('POST', 'dishes', dish);
export const changeDish = (dishId: string, dish: DishInput) =>
  send('PUT', `dishes/${id(dishId)}`, dish);
/** Takes a dish off today's menu, or puts it back. */
export const setOnToday = (dishId: string, onToday: boolean) =>
  send('PUT', `dishes/${id(dishId)}/today`, { onToday });
export const deleteDish = (dishId: string) => send('DELETE', `dishes/${id(dishId)}`);

export const getTables = (signal?: AbortSignal) =>
  read(z.object({ tables: z.array(tableSchema) }), 'tables', signal);
export const addTable = (label: string) => send('POST', 'tables', { label });
/** The table's QR code stays the same. */
export const renameTable = (tableId: string, label: string) =>
  send('PATCH', `tables/${id(tableId)}`, { label });
/** A new QR code for the table. The old one stops working. */
export const newTableCode = (tableId: string) => send('POST', `tables/${id(tableId)}/qr`);
export const deleteTable = (tableId: string) => send('DELETE', `tables/${id(tableId)}`);

export const getSettings = (signal?: AbortSignal) => read(settingsSchema, 'settings', signal);
export const saveSettings = (settings: Settings) => send('PUT', 'settings', settings);

export const getStaff = (signal?: AbortSignal) =>
  read(z.object({ staff: z.array(staffSchema) }), 'staff', signal);
export const addStaff = (name: string, role: StaffRole) => send('POST', 'staff', { name, role });
export const deleteStaff = (staffId: string) => send('DELETE', `staff/${id(staffId)}`);

export const getDevices = (signal?: AbortSignal) =>
  read(z.object({ devices: z.array(deviceSchema) }), 'devices', signal);
/** A code to type on a new kitchen screen or TV. */
export async function createPairingCode(kind: DeviceKind) {
  const data = await apiRequest('/v1/owner/pairing-codes', { method: 'POST', body: { kind } });
  return pairingCodeSchema.parse(data);
}
export const removeDevice = (deviceId: string) => send('DELETE', `devices/${id(deviceId)}`);
