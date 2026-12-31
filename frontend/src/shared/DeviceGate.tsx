// A kitchen screen or TV shows nothing until it belongs to the restaurant. Where the owner is signed
// in, it sets itself up with nothing to type. Any other device takes a short code, once.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Button, Spinner, TextField } from '../design-system';
import { errorCode, userMessage } from '../lib/api';
import { getDevice, getStaffSession, pairDevice, setUpOwnDevice } from '../lib/api/staffAuth';
import type { DeviceKind } from '../lib/api/schemas';
import styles from './DeviceGate.module.css';

/** How often to check that the owner has not removed this screen. */
const CHECK_MS = 30_000;

const names: Record<DeviceKind, string> = { KITCHEN: 'kitchen screen', DISPLAY: 'TV screen' };

const refusals: Record<string, string> = {
  PAIRING_CODE_INVALID: 'That code is wrong or too old. Get a new one from the owner dashboard.',
  TOO_MANY_ATTEMPTS: 'Too many tries. Wait a minute and try again.',
};

function PairScreen({ kind }: { kind: DeviceKind }) {
  const client = useQueryClient();
  const [code, setCode] = useState('');
  const pair = useMutation({
    mutationFn: () => pairDevice(kind, code),
    onSuccess: () => {
      // The screen may now belong to another restaurant: forget the orders it showed before.
      client.removeQueries({ queryKey: [kind === 'KITCHEN' ? 'kitchen' : 'display'] });
      return client.invalidateQueries({ queryKey: ['staff'] });
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (code.length === 6) pair.mutate();
  };

  return (
    <form className={styles.panel} onSubmit={submit} noValidate>
      <h2>Pair this {names[kind]}</h2>
      <p>
        On the owner dashboard, open Settings and choose “Add a {names[kind]}”. Type the code shown
        there.
      </p>
      <p>
        Or <Link to="/owner">sign in as the owner</Link> on this device, and it opens with no code.
      </p>
      <TextField
        label="Pairing code"
        value={code}
        inputMode="numeric"
        autoComplete="off"
        maxLength={6}
        onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
      />
      {pair.isError && (
        <p className={styles.error} role="alert">
          {refusals[errorCode(pair.error) ?? ''] ?? userMessage(pair.error)}
        </p>
      )}
      <Button type="submit" loading={pair.isPending} disabled={code.length !== 6}>
        Pair this screen
      </Button>
    </form>
  );
}

/** This device's pairing, made on the spot where the owner is signed in. */
async function pairedDevice(kind: DeviceKind, signal: AbortSignal) {
  const device = await getDevice(kind, signal);
  if (device || (await getStaffSession(signal))?.role !== 'OWNER') return device;
  await setUpOwnDevice(kind);
  return getDevice(kind, signal);
}

/**
 * Shows the screen only on a paired device. Without a backend to ask, the screen is shown as it
 * is, and says for itself that it is not connected.
 */
export function DeviceGate({ kind, children }: { kind: DeviceKind; children: ReactNode }) {
  const query = useQuery({
    queryKey: ['staff', 'device', kind],
    queryFn: ({ signal }) => pairedDevice(kind, signal),
    refetchInterval: CHECK_MS,
    refetchIntervalInBackground: true,
  });

  if (!query.isFetched) return <Spinner />;
  if (query.data === null) return <PairScreen kind={kind} />;
  return <>{children}</>;
}
