// The owner's own phone: the orders being served now and an alert when a new one arrives. It only
// shows: nothing can be changed from here, and orders are accepted on the dashboard. It installs as
// its own app.

import { useMemo } from 'react';
import { EmptyState, ScreenLayout, Spinner, StatusBadge } from '../../design-system';
import { getOwnerOrders } from '../../lib/api/owner';
import type { OwnerOrder, StaffSession } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { useSignOut, useStaffSession } from '../../shared/staffSession';
import { SignIn } from '../../shared/StaffSignIn';
import { PlatformSignIn } from './PlatformSignIn';
import { useWaitingAlert } from './alerts';
import { CURRENCY, Loaded, Quiet, useOwnerData } from './common';
import { useOrderAlerts } from './notifications';
import { clock, isWaiting, open, statuses } from './OrdersTab';
import styles from './Owner.module.css';
import { needsIphoneSteps, useInstall, useServiceWorker } from './phoneApp';

/** `who` is missing only when there is no backend to ask. */
function LiveOrders({ who }: { who: StaffSession | undefined }) {
  // Kept loading while another app is in front, which is when an alert matters.
  const query = useOwnerData('orders', getOwnerOrders, true);
  const signOut = useSignOut();
  const install = useInstall();
  const alerts = useOrderAlerts();
  const waitingOrders = useMemo(() => query.data?.orders.filter(isWaiting), [query.data]);
  const sound = useWaitingAlert(waitingOrders, alerts.state === 'on');

  const row = (order: OwnerOrder) => (
    <li key={order.id} className={styles.item}>
      <div className={styles.main}>
        <p className={styles.name}>
          Table {order.tableLabel} · #{order.orderNumber}
        </p>
        {order.lines.map((line, index) => (
          <p key={index}>
            {line.quantity} × {line.name}
            {line.options.length > 0 && (
              <span className={styles.muted}>
                {' '}
                ({line.options.map((option) => option.name).join(', ')})
              </span>
            )}
          </p>
        ))}
        <p className={styles.muted}>
          {clock(order.createdAt)} · {formatMoney(order.total, CURRENCY)}
        </p>
      </div>
      <StatusBadge {...statuses[order.status]} />
    </li>
  );

  return (
    <>
      <div className={styles.actions}>
        {install && <Quiet onClick={install}>Install app</Quiet>}
        {alerts.state === 'ask' && <Quiet onClick={() => void alerts.toggle()}>Allow alerts</Quiet>}
        {(alerts.state === 'on' || alerts.state === 'off') && (
          <Quiet onClick={() => void alerts.toggle()}>
            {alerts.state === 'on' ? 'Alerts on' : 'Alerts off'}
          </Quiet>
        )}
        <Quiet onClick={sound.toggle}>{sound.on ? '🔔 Sound on' : '🔕 Sound off'}</Quiet>
        {who && <Quiet onClick={() => signOut.mutate()}>Sign out</Quiet>}
      </div>
      {alerts.state === 'blocked' && (
        <p className={styles.muted}>
          Alerts are blocked. Allow notifications for this site in the phone’s settings.
        </p>
      )}

      <Loaded query={query}>
        {({ orders }) => {
          // The longest wait is at the top.
          const waiting = orders.filter(isWaiting).reverse();
          const going = orders.filter((order) => open.includes(order.status) && !isWaiting(order));
          if (waiting.length === 0 && going.length === 0) {
            return <EmptyState title="No open orders" />;
          }
          return (
            <>
              {waiting.length > 0 && (
                <section aria-label="Waiting">
                  <h2 className={styles.heading}>Waiting to be accepted ({waiting.length})</h2>
                  <p className={styles.muted}>Accept them on the restaurant's dashboard.</p>
                  <ul className={styles.list}>{waiting.map(row)}</ul>
                </section>
              )}
              {going.length > 0 && (
                <section aria-label="Accepted">
                  <h2 className={styles.heading}>Accepted ({going.length})</h2>
                  <ul className={styles.list}>{going.map(row)}</ul>
                </section>
              )}
            </>
          );
        }}
      </Loaded>
    </>
  );
}

export function PhoneScreen() {
  const me = useStaffSession();
  useServiceWorker();

  return (
    <ScreenLayout title="Live orders" width="narrow">
      {/* React puts these in the page's head, and takes them out on leaving this screen. */}
      <link rel="manifest" href="/phone.webmanifest" />
      <link rel="apple-touch-icon" href="/icons/phone-apple-180.png" />
      {/* The name under the icon on an iPhone. */}
      <meta name="apple-mobile-web-app-title" content="Orders" />
      {needsIphoneSteps() && (
        <p className={styles.muted}>
          To put this app on your iPhone, tap Share, then “Add to Home Screen”.
        </p>
      )}
      {!me.isFetched ? (
        <Spinner />
      ) : me.data === null ? (
        <SignIn />
      ) : me.data?.role === 'ADMIN' ? (
        <PlatformSignIn />
      ) : (
        <LiveOrders who={me.data} />
      )}
    </ScreenLayout>
  );
}
