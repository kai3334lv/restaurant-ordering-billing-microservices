// Shapes of the backend replies, checked when they arrive.
import { z } from 'zod';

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
  imageUrl: imageUrl.nullable(),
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

export type TableSession = z.infer<typeof tableSessionSchema>;
export type Menu = z.infer<typeof menuSchema>;
export type MenuItem = z.infer<typeof menuItemSchema>;
