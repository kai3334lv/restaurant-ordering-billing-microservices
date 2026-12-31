// Notifications for orders waiting to be accepted. They are shown through the phone app's service
// worker (public/phone-sw.js), which is the only way Android allows.

import { useState } from 'react';
import type { OwnerOrder } from '../../lib/api/schemas';

const OFF_KEY = 'phone-alerts-off';

export type AlertState = 'unsupported' | 'blocked' | 'ask' | 'off' | 'on';

function currentState(): AlertState {
  // Missing over plain http, and on an iPhone until the app is on the home screen.
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  if (Notification.permission === 'default') return 'ask';
  return localStorage.getItem(OFF_KEY) ? 'off' : 'on';
}

export function useOrderAlerts() {
  const [state, setState] = useState(currentState);

  const toggle = async () => {
    if (state === 'on') localStorage.setItem(OFF_KEY, 'yes');
    else localStorage.removeItem(OFF_KEY);
    // A browser only lets a page ask from a tap.
    if (state === 'ask') await Notification.requestPermission();
    setState(currentState());
  };

  return { state, toggle };
}

/** Says which table and order, and nothing else: it can show on a locked screen. */
export async function showOrderAlert(order: OwnerOrder) {
  const registration = await navigator.serviceWorker.ready;
  await registration.showNotification(`New order: table ${order.tableLabel}`, {
    body: `Order ${order.orderNumber} is waiting to be accepted.`,
    tag: `order-${order.id}`,
    icon: '/icons/phone-192.png',
  });
}
