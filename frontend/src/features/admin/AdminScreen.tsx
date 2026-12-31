// The platform administrator: adds restaurants and switches them off. It shows no restaurant's
// orders or money.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import {
  Button,
  EmptyState,
  Modal,
  ScreenLayout,
  Spinner,
  Switch,
  TextField,
  useToast,
} from '../../design-system';
import { errorCode, userMessage } from '../../lib/api';
import { addRestaurant, getRestaurants, setRestaurantActive } from '../../lib/api/admin';
import type { RestaurantAccount } from '../../lib/api/schemas';
import { useSignOut, useStaffSession } from '../../shared/staffSession';
import { SignIn } from '../../shared/StaffSignIn';
import styles from './Admin.module.css';

const refusals: Record<string, string> = {
  RESTAURANT_EXISTS: 'That restaurant is already on the list.',
  VALIDATION_FAILED: 'Check what you typed and try again.',
};

function useChange() {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (change: () => Promise<unknown>) => change(),
    onError: (error) =>
      toast({
        message: refusals[errorCode(error) ?? ''] ?? userMessage(error),
        tone: 'danger',
      }),
    onSettled: () => client.invalidateQueries({ queryKey: ['admin'] }),
  });
}

function AddRestaurant() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [tried, setTried] = useState(false);
  const action = useChange();
  const errors = {
    name: name.trim() ? undefined : 'Type the restaurant’s name.',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? undefined : 'Type an email address.',
  };

  const add = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (errors.name || errors.email) return;
    action.mutate(() => addRestaurant(name.trim(), email.trim()), {
      onSuccess: () => {
        setName('');
        setEmail('');
        setTried(false);
      },
    });
  };

  return (
    <form className={styles.form} onSubmit={add} noValidate>
      <TextField
        label="Restaurant name"
        value={name}
        maxLength={60}
        error={tried ? errors.name : undefined}
        onChange={(event) => setName(event.target.value)}
      />
      <TextField
        label="Owner’s email"
        hint="The owner signs in with it."
        type="email"
        autoComplete="off"
        value={email}
        maxLength={100}
        error={tried ? errors.email : undefined}
        onChange={(event) => setEmail(event.target.value)}
      />
      <Button type="submit" loading={action.isPending}>
        Add restaurant
      </Button>
    </form>
  );
}

function Restaurants() {
  const query = useQuery({
    queryKey: ['admin', 'restaurants'],
    queryFn: ({ signal }) => getRestaurants(signal),
  });
  const action = useChange();
  /** The restaurant about to be switched off, while its owner's customers can still order. */
  const [leaving, setLeaving] = useState<RestaurantAccount | null>(null);

  if (query.isPending) return <Spinner />;
  if (!query.data) {
    return (
      <EmptyState title="Not connected yet" description="This will work once the backend exists." />
    );
  }

  const { restaurants } = query.data;
  const set = (one: RestaurantAccount, active: boolean) =>
    action.mutate(() => setRestaurantActive(one.id, active), {
      onSettled: () => setLeaving(null),
    });

  return (
    <>
      <AddRestaurant />
      <h2 className={styles.heading}>Restaurants ({restaurants.length})</h2>
      <ul className={styles.list}>
        {restaurants.map((one) => (
          <li key={one.id} className={styles.item}>
            <div className={styles.main}>
              <p className={styles.name}>{one.name}</p>
              <p className={styles.muted}>{one.ownerEmail}</p>
              <p className={one.active ? styles.muted : styles.off}>
                {one.active ? 'Switched on' : 'Switched off'}
              </p>
            </div>
            <Switch
              label={`${one.name} is switched on`}
              checked={one.active}
              onChange={(on) => (on ? set(one, true) : setLeaving(one))}
            />
          </li>
        ))}
      </ul>
      <Modal
        open={leaving !== null}
        title={`Switch off ${leaving?.name ?? ''}?`}
        onClose={() => setLeaving(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setLeaving(null)}>
              Keep it on
            </Button>
            <Button loading={action.isPending} onClick={() => leaving && set(leaving, false)}>
              Switch off
            </Button>
          </>
        }
      >
        <p>Its customers cannot order and its staff screens stop, until you switch it on again.</p>
      </Modal>
    </>
  );
}

export function AdminScreen() {
  const me = useStaffSession();
  const signOut = useSignOut();
  // `undefined` means there is no backend to ask.
  const who = me.data;

  return (
    <ScreenLayout title="Platform admin" width="narrow">
      {!me.isFetched ? (
        <Spinner />
      ) : who === null ? (
        <SignIn />
      ) : (
        <>
          {who && (
            <div className={styles.who}>
              <p className={styles.muted}>{who.email}</p>
              <Button variant="secondary" onClick={() => signOut.mutate()}>
                Sign out
              </Button>
            </div>
          )}
          {who && who.role !== 'ADMIN' ? (
            <EmptyState title="Only the platform administrator can open this" />
          ) : (
            <Restaurants />
          )}
        </>
      )}
    </ScreenLayout>
  );
}
