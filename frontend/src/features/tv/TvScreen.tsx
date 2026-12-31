// Dining-area TV: shows how every table's order is getting on. Nobody touches this screen, apart
// from pairing it once from the owner dashboard.

import { useQuery } from '@tanstack/react-query';
import { EmptyState, ScreenLayout, Spinner } from '../../design-system';
import { getBoard } from '../../lib/api/display';
import { DeviceGate } from '../../shared/DeviceGate';
import { isSwitchedOff, SwitchedOff } from '../../shared/SwitchedOff';
import { useLiveReload } from '../../shared/useLiveReload';
import { useScreenAwake } from '../../shared/useScreenAwake';
import styles from './Tv.module.css';
import { TvBoard } from './TvBoard';

/** Live messages do the work; these checks are the safety net. */
const LIVE_REFRESH_MS = 30_000;
const PAUSED_REFRESH_MS = 15_000;

function Board() {
  const live = useLiveReload('/v1/display/events', 'display');
  const query = useQuery({
    queryKey: ['display'],
    queryFn: ({ signal }) => getBoard(signal),
    refetchInterval: live ? LIVE_REFRESH_MS : PAUSED_REFRESH_MS,
    refetchIntervalInBackground: true,
  });

  if (isSwitchedOff(query.error)) return <SwitchedOff />;
  if (query.data) {
    return (
      <>
        <TvBoard orders={query.data.orders} />
        {/* The last orders stay up while the connection is away. */}
        {(!live || query.isError) && <p className={styles.pages}>Reconnecting…</p>}
      </>
    );
  }
  return query.isPending ? (
    <Spinner />
  ) : (
    <EmptyState
      title="Not connected yet"
      description="Live order status will appear here once the order service exists."
    />
  );
}

export function TvScreen() {
  useScreenAwake();

  return (
    <ScreenLayout title="Order status" width="full" theme="tv">
      <DeviceGate kind="DISPLAY">
        <Board />
      </DeviceGate>
    </ScreenLayout>
  );
}
