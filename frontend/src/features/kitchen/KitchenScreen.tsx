// Kitchen screen: the only place where an order moves from new to served. No prices are shown.
// There is no kitchen sign-in yet, so this must not be given real data.

import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Button, EmptyState, ScreenLayout, Spinner } from '../../design-system';
import { useTapGuard } from '../../shared/tapGuard';
import { useLiveReload } from '../../shared/useLiveReload';
import { useScreenAwake } from '../../shared/useScreenAwake';
import { unlockSound, useChimes } from './alerts';
import { DishList } from './DishList';
import styles from './Kitchen.module.css';
import { OrderBoard } from './OrderBoard';
import { useKitchenOrders } from './useKitchen';

const tabs = ['Orders', 'Dishes'] as const;

export function KitchenScreen() {
  useTapGuard();
  useScreenAwake();
  const [params, setParams] = useSearchParams();
  const tab = tabs.find((name) => name === params.get('tab')) ?? 'Orders';
  const live = useLiveReload('/v1/kitchen/events', 'kitchen');
  const query = useKitchenOrders(live);
  const [sound, setSound] = useState(false);
  useChimes(query.data?.orders, sound);

  const toggleSound = () => {
    unlockSound();
    setSound(!sound);
  };

  return (
    <ScreenLayout title="Kitchen">
      {query.isPending ? (
        <Spinner />
      ) : !query.data ? (
        <EmptyState
          title="Not connected yet"
          description="This will work once the backend exists."
          action={
            <Button variant="secondary" onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <>
          <div className={styles.bar}>
            <nav className={styles.tabs} aria-label="Kitchen">
              {tabs.map((name) => (
                <button
                  key={name}
                  type="button"
                  className={styles.tab}
                  aria-current={name === tab ? 'page' : undefined}
                  onClick={() => setParams({ tab: name }, { replace: true })}
                >
                  {name}
                </button>
              ))}
            </nav>
            <span className={styles.muted} role="status">
              {live ? '● Live' : '○ Checking every few seconds'}
            </span>
            <Button variant="secondary" onClick={toggleSound}>
              {sound ? '🔔 Sound on' : '🔕 Sound off'}
            </Button>
          </div>
          {tab === 'Orders' ? <OrderBoard orders={query.data.orders} /> : <DishList />}
        </>
      )}
    </ScreenLayout>
  );
}
