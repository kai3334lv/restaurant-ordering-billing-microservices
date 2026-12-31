// Owner dashboard. The owner gets every admin right except changing preparation status. A manager
// signs in the same way, but has no settings and cannot give refunds.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { ScreenLayout, Spinner, useToast } from '../../design-system';
import { userMessage } from '../../lib/api';
import { getOwnerOrders, getSettings } from '../../lib/api/owner';
import type { StaffSession } from '../../lib/api/schemas';
import { getStaffSession, signOutStaff } from '../../lib/api/staffAuth';
import { Loaded, Quiet, useOwnerData } from './common';
import { MenuTab } from './MenuTab';
import { MoneyTab } from './MoneyTab';
import { isWaiting, OrdersTab } from './OrdersTab';
import styles from './Owner.module.css';
import { SalesTab } from './SalesTab';
import { SettingsTab } from './SettingsTab';
import { SignIn } from './SignIn';
import { TablesTab } from './TablesTab';

const allTabs = ['Orders', 'Menu', 'Tables', 'Money', 'Sales', 'Settings'] as const;
/** The API gives no currency to the owner yet; the restaurants so far work in rupees. */
const CURRENCY = 'INR';
/** How often to check that the sign-in has not ended. */
const CHECK_MS = 30_000;

/** Who is signed in, and the way out. */
function SignedInAs({ who }: { who: StaffSession }) {
  const client = useQueryClient();
  const toast = useToast();
  const signOut = useMutation({
    mutationFn: signOutStaff,
    onSuccess: () => {
      // Forget the lists, so that the next person to sign in starts afresh.
      client.setQueryData(['staff', 'me'], null);
      client.removeQueries({ queryKey: ['owner'] });
    },
    onError: (error) => toast({ message: userMessage(error), tone: 'danger' }),
  });

  return (
    <div className={styles.who}>
      <p className={styles.muted}>
        {who.role === 'OWNER' ? 'Owner' : 'Manager'} · {who.email}
      </p>
      <Quiet onClick={() => signOut.mutate()}>Sign out</Quiet>
    </div>
  );
}

/** `who` is missing only when there is no backend to ask. */
function Dashboard({ who }: { who: StaffSession | undefined }) {
  const [params, setParams] = useSearchParams();
  const isManager = who?.role === 'MANAGER';
  const tabs = allTabs.filter((name) => !(isManager && name === 'Settings'));
  const tab = tabs.find((name) => name === params.get('tab')) ?? 'Orders';
  const settings = useOwnerData('settings', getSettings);
  // Counted on every tab, so that a table is not left waiting while another tab is open.
  const orders = useOwnerData('orders', getOwnerOrders);
  const waiting = orders.data?.orders.filter(isWaiting).length ?? 0;

  return (
    <Loaded query={settings}>
      {(restaurant) => (
        <>
          {who && <SignedInAs who={who} />}
          <nav className={styles.tabs} aria-label="Dashboard">
            {tabs.map((name) => (
              <button
                key={name}
                type="button"
                className={styles.tab}
                aria-current={name === tab ? 'page' : undefined}
                onClick={() => setParams({ tab: name }, { replace: true })}
              >
                {name === 'Orders' && waiting > 0 ? `${name} (${waiting})` : name}
              </button>
            ))}
          </nav>
          {tab === 'Orders' && <OrdersTab currency={CURRENCY} />}
          {tab === 'Menu' && <MenuTab currency={CURRENCY} />}
          {tab === 'Tables' && <TablesTab restaurant={restaurant.name} />}
          {tab === 'Money' && <MoneyTab currency={CURRENCY} canRefund={!isManager} />}
          {tab === 'Sales' && <SalesTab currency={CURRENCY} />}
          {tab === 'Settings' && <SettingsTab settings={restaurant} />}
        </>
      )}
    </Loaded>
  );
}

export function OwnerScreen() {
  const me = useQuery({
    queryKey: ['staff', 'me'],
    queryFn: ({ signal }) => getStaffSession(signal),
    refetchInterval: CHECK_MS,
  });

  return (
    <ScreenLayout title="Owner dashboard" width="narrow">
      {!me.isFetched ? <Spinner /> : me.data === null ? <SignIn /> : <Dashboard who={me.data} />}
    </ScreenLayout>
  );
}
