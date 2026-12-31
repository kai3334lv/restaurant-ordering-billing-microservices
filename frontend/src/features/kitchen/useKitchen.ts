// Loading the kitchen's lists, keeping them current and making changes.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useToast } from '../../design-system';
import { errorCode, userMessage } from '../../lib/api';
import { getKitchenDishes, getKitchenOrders } from '../../lib/api/kitchen';
import { watchEvents } from '../../lib/realtime/sessionEvents';

/** Live messages do the work. These are the safety net, and much quicker when they are down. */
const LIVE_REFRESH_MS = 30_000;
const PAUSED_REFRESH_MS = 5_000;

/** True while live messages are arriving. */
export function useKitchenLive(): boolean {
  const client = useQueryClient();
  const [live, setLive] = useState(false);

  useEffect(() => {
    const reload = () => void client.invalidateQueries({ queryKey: ['kitchen'] });
    return watchEvents('/v1/kitchen/events', {
      onConnect: () => {
        setLive(true);
        reload();
      },
      onDisconnect: () => setLive(false),
      onEvent: reload,
    });
  }, [client]);

  return live;
}

export const useKitchenOrders = (live: boolean) =>
  useQuery({
    queryKey: ['kitchen', 'orders'],
    queryFn: ({ signal }) => getKitchenOrders(signal),
    refetchInterval: live ? LIVE_REFRESH_MS : PAUSED_REFRESH_MS,
    // A kitchen screen is often left in the background. It must still hear new orders.
    refetchIntervalInBackground: true,
  });

export const useKitchenDishes = () =>
  useQuery({
    queryKey: ['kitchen', 'dishes'],
    queryFn: ({ signal }) => getKitchenDishes(signal),
    refetchInterval: LIVE_REFRESH_MS,
  });

const refusals: Record<string, string> = {
  VERSION_CONFLICT: 'This order has just changed. Check it and try again.',
  INVALID_TRANSITION: 'This order has just changed. Check it and try again.',
  PAYMENT_ALREADY_PENDING: 'The customer is paying for this order now. Try again in a moment.',
};

/** Runs one change, says why if it is refused, then loads the lists again. */
export function useKitchenAction() {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (change: () => Promise<unknown>) => change(),
    onError: (error) =>
      toast({ message: refusals[errorCode(error) ?? ''] ?? userMessage(error), tone: 'danger' }),
    onSettled: () => client.invalidateQueries({ queryKey: ['kitchen'] }),
  });
}
