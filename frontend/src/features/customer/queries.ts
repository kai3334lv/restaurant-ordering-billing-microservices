// Loading the menu and the price of the cart. Several customer pages need the same ones.

import { useQuery } from '@tanstack/react-query';
import { getMenu, getQuote } from '../../lib/api/customer';
import type { CartItem } from '../../lib/api/schemas';

export const menuKey = (sessionId: string) => ['customer', 'menu', sessionId] as const;

export function useMenu(sessionId: string) {
  return useQuery({
    queryKey: menuKey(sessionId),
    queryFn: ({ signal }) => getMenu(sessionId, signal),
  });
}

export const quoteKey = (sessionId: string, items: CartItem[]) =>
  ['customer', 'quote', sessionId, items] as const;

export function useQuote(sessionId: string, items: CartItem[]) {
  return useQuery({
    queryKey: quoteKey(sessionId, items),
    queryFn: ({ signal }) => getQuote(sessionId, items, signal),
    enabled: items.length > 0,
    // Keeps the last total on screen while a changed cart is being priced.
    placeholderData: (previous) => previous,
  });
}
