/** Reading what the backend says when it refuses a quote or an order. */
import { ApiError, errorCode, userMessage } from '../../lib/api';
import { quoteSchema, type Quote } from '../../lib/api/schemas';

const details = (error: unknown): unknown =>
  error instanceof ApiError
    ? (error.body as { error?: { details?: unknown } } | null | undefined)?.error?.details
    : undefined;

/** The dishes or options that are sold out or gone. */
export function refusedIds(error: unknown): string[] {
  if (errorCode(error) !== 'ITEM_UNAVAILABLE') return [];
  const ids = (details(error) as { ids?: unknown } | undefined)?.ids;
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
}

/** The new price sent with "the price has changed". */
export function newQuote(error: unknown): Quote | undefined {
  if (errorCode(error) !== 'PRICE_CHANGED') return undefined;
  return quoteSchema.safeParse((details(error) as { quote?: unknown } | undefined)?.quote).data;
}

/** The words for a failed order. The customer must know whether it is safe to tap again. */
export function orderMessage(error: unknown): string {
  switch (errorCode(error)) {
    case 'PRICE_CHANGED':
      return 'Prices have changed. Check the new total, then place your order again.';
    case 'RESTAURANT_CLOSED':
      return 'The restaurant has stopped taking orders. Nothing was ordered.';
    case 'RESTAURANT_UNAVAILABLE':
      return 'Ordering is not available here. Nothing was ordered: please ask a member of staff.';
    case 'RATE_LIMITED':
      return 'Too many tries. Wait a moment, then tap Place order again.';
    case 'SESSION_EXPIRED':
      return userMessage(error);
    case undefined:
      return 'We could not confirm your order. Tap Place order again: it will not be ordered twice.';
    default:
      return 'The order was not accepted. Please check your cart or ask a member of staff.';
  }
}
