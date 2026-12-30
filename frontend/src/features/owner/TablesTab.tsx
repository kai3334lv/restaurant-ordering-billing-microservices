// Tables, and the address each table's QR code has to open.

import { useState, type FormEvent } from 'react';
import { Button, TextField } from '../../design-system';
import { addTable, deleteTable, getTables } from '../../lib/api/owner';
import { Confirm, Loaded, Quiet, useOwnerAction, useOwnerData, type Question } from './common';
import styles from './Owner.module.css';

export function TablesTab() {
  const query = useOwnerData('tables', getTables);
  const action = useOwnerAction();
  const [label, setLabel] = useState('');
  const [question, setQuestion] = useState<Question | null>(null);

  const add = (event: FormEvent) => {
    event.preventDefault();
    if (!label.trim()) return;
    action.mutate(() => addTable(label.trim()), { onSuccess: () => setLabel('') });
  };

  return (
    <Loaded query={query}>
      {({ tables }) => (
        <>
          <form className={styles.form} onSubmit={add}>
            <TextField
              label="New table name"
              hint="Such as T05 or Garden 2"
              value={label}
              maxLength={10}
              onChange={(event) => setLabel(event.target.value)}
            />
            <Button type="submit" loading={action.isPending}>
              Add table
            </Button>
          </form>
          <ul className={styles.list}>
            {tables.map((table) => {
              const address = `${window.location.origin}/t/${table.token}`;
              return (
                <li key={table.id} className={styles.item}>
                  <div className={styles.main}>
                    <p className={styles.name}>Table {table.label}</p>
                    <a className={styles.address} href={address}>
                      {address}
                    </a>
                  </div>
                  <div className={styles.actions}>
                    <Quiet
                      danger
                      label={`Remove table ${table.label}`}
                      onClick={() =>
                        setQuestion({
                          title: `Remove table ${table.label}?`,
                          message: 'Its QR code will stop working.',
                          answer: 'Remove table',
                          run: () => deleteTable(table.id),
                        })
                      }
                    >
                      Remove
                    </Quiet>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className={styles.muted}>Each table&rsquo;s QR code should open its own address.</p>
          <Confirm question={question} onClose={() => setQuestion(null)} />
        </>
      )}
    </Loaded>
  );
}
