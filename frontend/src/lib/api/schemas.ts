// Shapes of the backend replies, checked when they arrive.
import { z } from '../zod';

const money = z.int().nonnegative();

/** Only addresses that are safe to put in `href` or `src`. */
const webUrl = z.string().refine((value) => /^https?:\/\//i.test(value), 'Expected http(s) URL');
const imageUrl = z
  .string()
  .refine((value) => /^(https?:\/\/|\/(?!\/)|data:image\/)/i.test(value), 'Unsafe image URL');

export const paymentMethodSchema = z.enum(['UPI', 'CARD', 'CASH']);

export const tableSessionSchema = z.object({
  sessionId: z.string().min(1),
  expiresAt: z.string(),
  table: z.object({ label: z.string() }),
  restaurant: z.object({
    name: z.string(),
    logoUrl: imageUrl.nullable(),
    coverImageUrl: imageUrl.nullable(),
    description: z.string().nullable(),
    address: z.string().nullable(),
    openingHours: z.string().nullable(),
    currency: z.string().regex(/^[A-Z]{3}$/),
    acceptingOrders: z.boolean(),
    instagramUrl: webUrl.nullable(),
    googleReviewUrl: webUrl.nullable(),
  }),
  paymentMethods: z.array(paymentMethodSchema),
  limits: z.object({
    maxQuantity: z.int().positive(),
    maxNoteLength: z.int().nonnegative(),
    maxInstructionsLength: z.int().nonnegative(),
  }),
});

const optionSchema = z.object({
  id: z.string(),
  name: z.string(),
  priceDelta: z.int(),
  available: z.boolean(),
});

const optionGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  minSelect: z.int().nonnegative(),
  maxSelect: z.int().nonnegative(),
  options: z.array(optionSchema),
});

const menuItemSchema = z.object({
  id: z.string(),
  categoryId: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  price: money,
  diet: z.enum(['VEG', 'NON_VEG']),
  dietaryTags: z.array(z.string()),
  available: z.boolean(),
  featured: z.boolean(),
  popular: z.boolean(),
  optionGroups: z.array(optionGroupSchema),
});

export const menuSchema = z.object({
  categories: z.array(z.object({ id: z.string(), name: z.string() })),
  items: z.array(menuItemSchema),
});

/** Who is signed in. The phone number arrives with all but its last digits hidden. */
export const meSchema = z.object({
  signedIn: z.boolean(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  /** The number was linked over a year ago, so the SMS code alone is no longer enough. */
  needsGoogle: z.boolean(),
});

/** The sign-in discount at this restaurant. Null means there is nothing to offer. */
export const rewardSchema = z.object({
  reward: z
    .object({
      percent: z.int().positive(),
      uses: z.int().positive(),
      /** How many are left, or null for someone who has not signed in. */
      remaining: z.int().nonnegative().nullable(),
    })
    .nullable(),
});

export type Me = z.infer<typeof meSchema>;
export type Reward = z.infer<typeof rewardSchema>['reward'];

// The owner sees every dish, including the ones taken off for today.
export const ownerDishSchema = menuItemSchema.extend({ onToday: z.boolean() });

export const ownerMenuSchema = z.object({
  categories: menuSchema.shape.categories,
  items: z.array(ownerDishSchema),
});

/** What the owner types in to add or change a dish. */
export const dishInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  categoryId: z.string().min(1),
  price: money.positive(),
  diet: z.enum(['VEG', 'NON_VEG']),
  description: z.string().max(200).nullable(),
});

export type OwnerDish = z.infer<typeof ownerDishSchema>;
export type OwnerMenu = z.infer<typeof ownerMenuSchema>;
export type DishInput = z.infer<typeof dishInputSchema>;

// What the customer wants to buy. The phone sends no prices: the backend works them out.
export const cartItemSchema = z.object({
  menuItemId: z.string().min(1),
  quantity: z.int().positive(),
  optionIds: z.array(z.string()),
  note: z.string(),
});

const lineSchema = z.object({
  menuItemId: z.string(),
  name: z.string(),
  quantity: z.int().positive(),
  unitPrice: money,
  options: z.array(z.object({ name: z.string(), priceDelta: z.int() })),
  note: z.string(),
  lineTotal: money,
});

const namedAmount = z.object({ name: z.string(), amount: money });

const totals = {
  subtotal: money,
  discounts: z.array(namedAmount),
  charges: z.array(namedAmount),
  taxes: z.array(namedAmount.extend({ includedInPrices: z.boolean() })),
  total: money,
};

export const quoteSchema = z.object({ ...totals, lines: z.array(lineSchema) });

export const orderStatusSchema = z.enum([
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'SERVED',
  'CANCELLED',
]);

export const orderSchema = z.object({
  ...totals,
  id: z.string().min(1),
  orderNumber: z.int(),
  tableLabel: z.string(),
  status: orderStatusSchema,
  statusReason: z.string().nullable(),
  estimatedReadyAt: z.string().nullable(),
  specialInstructions: z.string(),
  lines: z.array(lineSchema),
  billId: z.string(),
  version: z.int(),
  createdAt: z.string(),
});

// Links that start a payment. Only these kinds of address are ever put on screen.
const nextStepSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('OPEN_UPI_APP'), uri: z.string().regex(/^upi:\/\//i) }),
  z.object({ type: z.literal('REDIRECT'), url: z.string().regex(/^https:\/\//i) }),
  z.object({ type: z.literal('PAY_AT_COUNTER') }),
]);

export const paymentSchema = z.object({
  id: z.string().min(1),
  method: paymentMethodSchema,
  amount: money,
  status: z.enum(['PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'EXPIRED']),
  nextStep: nextStepSchema.nullable(),
  transactionReference: z.string().nullable(),
  expiresAt: z.string().nullable(),
  paidAt: z.string().nullable(),
});

export const billSchema = z.object({
  ...totals,
  id: z.string().min(1),
  receiptNumber: z.string().nullable(),
  status: z.enum(['UNPAID', 'PENDING', 'PAID', 'PARTIALLY_REFUNDED', 'REFUNDED']),
  orderIds: z.array(z.string()),
  lines: z.array(lineSchema),
  payments: z.array(paymentSchema),
  refunds: z.array(
    z.object({
      amount: money,
      status: z.enum(['REQUESTED', 'PROCESSING', 'SUCCEEDED', 'FAILED']),
      reference: z.string().nullable(),
      createdAt: z.string(),
    }),
  ),
  version: z.int(),
  createdAt: z.string(),
});

export type TableSession = z.infer<typeof tableSessionSchema>;
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;
export type Payment = z.infer<typeof paymentSchema>;
export type Bill = z.infer<typeof billSchema>;
export interface NewPayment {
  method: PaymentMethod;
  /** The amount the customer saw. The backend refuses the payment if it no longer matches. */
  expectedAmount: number;
}
export type CartItem = z.infer<typeof cartItemSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type Order = z.infer<typeof orderSchema>;
export type OrderStatus = z.infer<typeof orderStatusSchema>;
export interface NewOrder {
  items: CartItem[];
  specialInstructions: string;
  /** The total the customer saw. The backend refuses the order if it no longer matches. */
  expectedTotal: number;
}
export type Menu = z.infer<typeof menuSchema>;
export type MenuItem = z.infer<typeof menuItemSchema>;

// The rest of the owner's side. The kitchen alone changes `status`; a "Hurry Up" only adds a time.
export const ownerOrderSchema = orderSchema.extend({
  hurriedAt: z.string().nullable(),
  /** The kitchen has pressed "Got it". */
  hurrySeen: z.boolean(),
});
/** The owner also sees why money was given back. Customers are not sent that. */
export const ownerBillSchema = billSchema.extend({
  tableLabel: z.string(),
  refunds: z.array(billSchema.shape.refunds.element.extend({ reason: z.string().nullable() })),
});
/** `amount` in paise. `expectedVersion` is the bill's, as the screen showed it. */
export interface RefundRequest {
  amount: number;
  reason: string;
  expectedVersion: number;
}

export const tableSchema = z.object({
  id: z.string().min(1),
  label: z.string(),
  /** The secret part of the address in the table's QR code. */
  token: z.string().min(1),
  /** Needs attention: food was served and is not paid for, or a Hurry Up has not been seen. */
  status: z.enum(['FREE', 'IN_USE', 'NEEDS_ATTENTION']),
});

/** A restaurant as the platform administrator sees it: no orders and no money. */
export const restaurantAccountSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  ownerEmail: z.string(),
  active: z.boolean(),
});

export const settingsSchema = z.object({
  name: z.string().trim().min(1).max(60),
  /** Shown to customers when they scan a table's code. A new one is sent as a `data:` picture. */
  logoUrl: imageUrl.nullable(),
  address: z.string().max(200).nullable(),
  openingHours: z.string().max(100).nullable(),
  /** How long an accepted order is expected to take. */
  cookingMinutes: z.int().min(1).max(180),
  acceptingOrders: z.boolean(),
  instagramUrl: webUrl.nullable(),
  googleReviewUrl: webUrl.nullable(),
});

export const staffRoleSchema = z.enum(['MANAGER', 'KITCHEN']);
export const staffSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(60),
  role: staffRoleSchema,
});

const dishCountSchema = z.object({ name: z.string(), quantity: z.int().positive() });

/** What was sold, worked out by the backend. Days are the restaurant's own, newest first. */
export const salesReportSchema = z.object({
  days: z.array(
    z.object({
      date: z.iso.date(),
      received: money,
      bills: z.int().nonnegative(),
      /** The few dishes that sold most. */
      dishes: z.array(dishCountSchema),
    }),
  ),
  /** The same figures for all those days together. */
  received: money,
  bills: z.int().nonnegative(),
  dishes: z.array(dishCountSchema),
});
export type SalesReport = z.infer<typeof salesReportSchema>;
export type DishCount = z.infer<typeof dishCountSchema>;

/** Who is signed in to the owner dashboard. */
export const staffSessionSchema = z.object({
  /** ADMIN runs the platform and belongs to no restaurant. */
  role: z.enum(['OWNER', 'MANAGER', 'ADMIN']),
  email: z.string().min(1),
});

/** Kitchen screens and TVs are not people: they are paired once and can be removed. */
export const deviceKindSchema = z.enum(['KITCHEN', 'DISPLAY']);
export const deviceSchema = z.object({
  id: z.string().min(1),
  kind: deviceKindSchema,
  name: z.string().min(1),
  pairedAt: z.iso.datetime(),
});
export const pairingCodeSchema = z.object({
  code: z.string().regex(/^\d{6}$/),
  expiresAt: z.iso.datetime(),
});

export type StaffSession = z.infer<typeof staffSessionSchema>;
export type DeviceKind = z.infer<typeof deviceKindSchema>;
export type Device = z.infer<typeof deviceSchema>;
export type PairingCode = z.infer<typeof pairingCodeSchema>;

export type OwnerOrder = z.infer<typeof ownerOrderSchema>;
export type OwnerBill = z.infer<typeof ownerBillSchema>;
export type Table = z.infer<typeof tableSchema>;
export type Settings = z.infer<typeof settingsSchema>;
export type RestaurantAccount = z.infer<typeof restaurantAccountSchema>;
export type StaffRole = z.infer<typeof staffRoleSchema>;
export type Staff = z.infer<typeof staffSchema>;

// The kitchen's view of an order. It carries no prices at all.
export const kitchenOrderSchema = z.object({
  id: z.string().min(1),
  orderNumber: z.int(),
  tableLabel: z.string(),
  status: orderStatusSchema,
  lines: z.array(
    z.object({
      name: z.string(),
      quantity: z.int().positive(),
      options: z.array(z.string()),
      note: z.string(),
    }),
  ),
  specialInstructions: z.string(),
  createdAt: z.string(),
  estimatedReadyAt: z.string().nullable(),
  version: z.int(),
  /** Set while a "Hurry Up" is waiting to be seen. */
  hurriedAt: z.string().nullable(),
  /** Where a wrong tap can go back to, for a short while. */
  undoTo: orderStatusSchema.nullable(),
});

export const kitchenDishSchema = z.object({
  id: z.string(),
  name: z.string(),
  diet: z.enum(['VEG', 'NON_VEG']),
  available: z.boolean(),
});

// The TV sees even less: no notes, no prices and nothing about who ordered.
export const tvOrderSchema = z.object({
  id: z.string().min(1),
  orderNumber: z.int(),
  tableLabel: z.string(),
  status: z.enum(['ACCEPTED', 'PREPARING', 'READY']),
  estimatedReadyAt: z.string().nullable(),
  lines: z.array(z.object({ name: z.string(), quantity: z.int().positive() })),
});
export type TvOrder = z.infer<typeof tvOrderSchema>;

export interface StatusChange {
  to: OrderStatus;
  /** The version the kitchen was looking at. */
  expectedVersion: number;
  /** When cancelling: what the customer is told. */
  reason?: string;
}

export type KitchenOrder = z.infer<typeof kitchenOrderSchema>;
export type KitchenDish = z.infer<typeof kitchenDishSchema>;
