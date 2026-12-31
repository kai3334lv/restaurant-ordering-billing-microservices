// The restaurant's own details, whether it is taking orders, its screens and who works there.

import { useState, type FormEvent } from 'react';
import { Button, Switch, TextField, useToast } from '../../design-system';
import { addStaff, deleteStaff, getStaff, saveSettings } from '../../lib/api/owner';
import type { Settings, StaffRole } from '../../lib/api/schemas';
import { Confirm, Loaded, Quiet, useOwnerAction, useOwnerData, type Question } from './common';
import styles from './Owner.module.css';
import { ScreensList } from './ScreensList';

const roles: Record<StaffRole, string> = { MANAGER: 'Manager', KITCHEN: 'Kitchen' };
const webAddress = /^https?:\/\/\S+$/i;

function Details({ saved }: { saved: Settings }) {
  const action = useOwnerAction();
  const toast = useToast();
  const [form, setForm] = useState({
    name: saved.name,
    address: saved.address ?? '',
    openingHours: saved.openingHours ?? '',
    instagramUrl: saved.instagramUrl ?? '',
    googleReviewUrl: saved.googleReviewUrl ?? '',
  });
  const [tried, setTried] = useState(false);

  const badLink = (value: string) =>
    tried && value.trim() && !webAddress.test(value.trim())
      ? 'Start the address with https://'
      : undefined;

  const field = (key: keyof typeof form, label: string, maxLength: number, error?: string) => (
    <TextField
      label={label}
      value={form[key]}
      maxLength={maxLength}
      onChange={(event) => setForm({ ...form, [key]: event.target.value })}
      error={error}
    />
  );

  const save = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    const links = [form.instagramUrl, form.googleReviewUrl].map((link) => link.trim());
    if (!form.name.trim() || links.some((link) => link && !webAddress.test(link))) return;
    action.mutate(
      () =>
        saveSettings({
          name: form.name.trim(),
          address: form.address.trim() || null,
          openingHours: form.openingHours.trim() || null,
          instagramUrl: form.instagramUrl.trim() || null,
          googleReviewUrl: form.googleReviewUrl.trim() || null,
          acceptingOrders: saved.acceptingOrders,
        }),
      { onSuccess: () => toast({ message: 'Details saved.' }) },
    );
  };

  return (
    <>
      <div className={styles.head}>
        <p>{saved.acceptingOrders ? 'Taking orders' : 'Not taking orders'}</p>
        <Switch
          checked={saved.acceptingOrders}
          label="Taking orders"
          onChange={(on) => action.mutate(() => saveSettings({ ...saved, acceptingOrders: on }))}
        />
      </div>
      <form className={styles.form} onSubmit={save} noValidate>
        {field(
          'name',
          'Restaurant name',
          60,
          tried && !form.name.trim() ? 'Type a name.' : undefined,
        )}
        {field('address', 'Address', 200)}
        {field('openingHours', 'Opening hours', 100)}
        {field('instagramUrl', 'Instagram link', 200, badLink(form.instagramUrl))}
        {field('googleReviewUrl', 'Google review link', 200, badLink(form.googleReviewUrl))}
        <Button type="submit" loading={action.isPending}>
          Save details
        </Button>
      </form>
    </>
  );
}

function StaffList() {
  const query = useOwnerData('staff', getStaff);
  const action = useOwnerAction();
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffRole>('KITCHEN');
  const [question, setQuestion] = useState<Question | null>(null);

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    action.mutate(() => addStaff(name.trim(), role), { onSuccess: () => setName('') });
  };

  return (
    <Loaded query={query}>
      {({ staff }) => (
        <>
          <h2 className={styles.heading}>Staff</h2>
          <ul className={styles.list}>
            {staff.map((person) => (
              <li key={person.id} className={styles.item}>
                <div className={styles.main}>
                  <p className={styles.name}>{person.name}</p>
                  <p className={styles.muted}>{roles[person.role]}</p>
                </div>
                <div className={styles.actions}>
                  <Quiet
                    danger
                    label={`Remove ${person.name}`}
                    onClick={() =>
                      setQuestion({
                        title: `Remove ${person.name}?`,
                        message: 'They will no longer be on the staff list.',
                        answer: 'Remove',
                        run: () => deleteStaff(person.id),
                      })
                    }
                  >
                    Remove
                  </Quiet>
                </div>
              </li>
            ))}
          </ul>
          <form className={styles.form} onSubmit={add}>
            <TextField
              label="New staff member"
              value={name}
              maxLength={60}
              onChange={(event) => setName(event.target.value)}
            />
            <label className={styles.field}>
              Role
              <select
                className={styles.control}
                value={role}
                onChange={(event) => setRole(event.target.value as StaffRole)}
              >
                <option value="KITCHEN">Kitchen</option>
                <option value="MANAGER">Manager</option>
              </select>
            </label>
            <Button variant="secondary" type="submit" loading={action.isPending}>
              Add staff member
            </Button>
          </form>
          <Confirm question={question} onClose={() => setQuestion(null)} />
        </>
      )}
    </Loaded>
  );
}

export function SettingsTab({ settings }: { settings: Settings }) {
  return (
    <>
      <Details saved={settings} />
      <ScreensList />
      <StaffList />
    </>
  );
}
