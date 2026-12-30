// Loading data. Checks every 15 s if live updates are off.

import { useQuery } from '@tanstack/react-query';
import { getBill, getBills, getMenu, getOrder, getOrders, getQuote } from '../../lib/api/customer';
import type { CartItem } from '../../lib/api/schemas';
import { useCustomer } from './context';
import { isFinished } from './orderStatus';

const POLL_MS = 15_000;

export const meKey = ['customer', 'me'] as const;
export const rewardKey = (sessionId: string) => ['customer', 'reward', sessionId] as const;
export const menuKey = (sessionId: string) => ['customer', 'menu', sessionId] as const;
export const quotesKey = (sessionId: string) => ['customer', 'quote', sessionId] as const;
export const quoteKey = (sessionId: string, items: CartItem[]) =>
  [...quotesKey(sessionId), items] as const;
export const ordersKey = (sessionId: string) => ['customer', 'orders', sessionId] as const;
export const orderKey = (sessionId: string, orderId: string) =>
  ['customer', 'order', sessionId, orderId] as const;
export const billsKey = (sessionId: string) => ['customer', 'bills', sessionId] as const;
export const billKey = (sessionId: string, billId: string) =>
  ['customer', 'bill', sessionId, billId] as const;

export function useMenu() {
  const { session, connection } = useCustomer();
  const { sessionId } = session;
  return useQuery({
    queryKey: menuKey(sessionId),
    queryFn: ({ signal }) => getMenu(sessionId, signal),
    refetchInterval: connection === 'live' ? false : POLL_MS,
  });
}

export function useQuote(items: CartItem[]) {
  const { session, connection } = useCustomer();
  const { sessionId } = session;
  return useQuery({
    queryKey: quoteKey(sessionId, items),
    queryFn: ({ signal }) => getQuote(sessionId, items, signal),
    enabled: items.length > 0,
    // Keeps the last total on screen while a changed cart is being priced.
    placeholderData: (previous) => previous,
    refetchInterval: connection === 'live' ? false : POLL_MS,
  });
}

export function useOrder(orderId: string) {
  const { session, connection } = useCustomer();
  const { sessionId } = session;
  return useQuery({
    queryKey: orderKey(sessionId, orderId),
    queryFn: ({ signal }) => getOrder(sessionId, orderId, signal),
    refetchInterval: ({ state }) =>
      connection === 'live' || (state.data && isFinished(state.data.status)) ? false : POLL_MS,
  });
}

export function useBill(billId: string) {
  const { session, connection } = useCustomer();
  const { sessionId } = session;
  return useQuery({
    queryKey: billKey(sessionId, billId),
    queryFn: ({ signal }) => getBill(sessionId, billId, signal),
    // Only a payment being confirmed changes by itself.
    refetchInterval: ({ state }) =>
      connection !== 'live' && state.data?.status === 'PENDING' ? POLL_MS : false,
  });
}

export function useBills() {
  const { session } = useCustomer();
  const { sessionId } = session;
  return useQuery({
    queryKey: billsKey(sessionId),
    queryFn: ({ signal }) => getBills(sessionId, signal),
  });
}

/** This visit's orders, newest first. */
export function useOrders() {
  const { session, connection } = useCustomer();
  const { sessionId } = session;
  return useQuery({
    queryKey: ordersKey(sessionId),
    queryFn: ({ signal }) => getOrders(sessionId, signal),
    select: (orders) => [...orders].sort((a, b) => b.orderNumber - a.orderNumber),
    refetchInterval: ({ state }) =>
      connection !== 'live' && state.data?.some((order) => !isFinished(order.status))
        ? POLL_MS
        : false,
  });
}
