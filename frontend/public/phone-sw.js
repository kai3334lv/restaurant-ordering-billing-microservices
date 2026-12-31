// The phone app's service worker: the part of the app that a phone can wake to show an alert.
// It keeps no copy of any page or data.

self.addEventListener('install', () => self.skipWaiting());

// Sent by the backend when an order arrives and the app is closed. See
// docs/customer-api-proposal.md. An alert has to be shown for every message.
self.addEventListener('push', (event) => {
  let order = {};
  try {
    order = event.data.json() ?? {};
  } catch {
    // Shown without details.
  }
  const known = order.orderNumber && order.tableLabel;
  event.waitUntil(
    self.registration.showNotification(
      known ? `New order: table ${order.tableLabel}` : 'New order',
      {
        body: known
          ? `Order ${order.orderNumber} is waiting to be accepted.`
          : 'Open the app to see it.',
        tag: order.orderId ? `order-${order.orderId}` : 'order',
        icon: '/icons/phone-192.png',
      },
    ),
  );
});

// Tapping an alert brings the app to the front, or opens it.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((window) => new URL(window.url).pathname === '/phone');
      return open ? open.focus() : self.clients.openWindow('/phone');
    }),
  );
});
