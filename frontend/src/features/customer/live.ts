// Keeps the screen up to date: when the backend says something changed, it is loaded again.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { watchSession } from '../../lib/realtime/sessionEvents';
import { billKey, billsKey, menuKey, orderKey, ordersKey, quotesKey } from './queries';

export type Connection = 'connecting' | 'live' | 'paused';

export function useLiveUpdates(sessionId: string): Connection {
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<Connection>('connecting');

  useEffect(() => {
    const reload = (...keys: (readonly unknown[])[]) => {
      for (const queryKey of keys) void queryClient.invalidateQueries({ queryKey });
    };
    const menu = () => reload(menuKey(sessionId), quotesKey(sessionId));

    return watchSession(sessionId, {
      onConnect: () => {
        setConnection('live');
        menu();
        // Every single order and bill as well as the lists of them.
        reload(ordersKey(sessionId), ['customer', 'order', sessionId]);
        reload(billsKey(sessionId), ['customer', 'bill', sessionId]);
      },
      onDisconnect: () => setConnection('paused'),
      onEvent: (event) => {
        if (event.type === 'menu.updated') menu();
        if (event.type === 'order.updated') {
          reload(orderKey(sessionId, event.orderId), ordersKey(sessionId));
        }
        if (event.type === 'bill.updated') {
          reload(billKey(sessionId, event.billId), billsKey(sessionId));
        }
      },
    });
  }, [sessionId, queryClient]);

  return connection;
}
