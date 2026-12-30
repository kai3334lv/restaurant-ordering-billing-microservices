// Stands in for Google sign-in: pick a made-up account. Nothing is sent to Google.

import { useState } from 'react';
import { Button } from '../design-system';
import type { GoogleButtonProps } from '../lib/auth/google';
import styles from './PretendGoogle.module.css';

const accounts = ['asha@example.com', 'ravi@example.com', 'meera@example.com'];

export function PretendGoogle({ onCredential, disabled }: GoogleButtonProps) {
  const [email, setEmail] = useState(accounts[0]!);

  return (
    <div className={styles.pretend}>
      <label>
        Sample account
        <select value={email} onChange={(event) => setEmail(event.target.value)}>
          {accounts.map((account) => (
            <option key={account}>{account}</option>
          ))}
        </select>
      </label>
      <Button
        variant="secondary"
        disabled={disabled}
        onClick={() => onCredential(`sample:${email}`)}
      >
        Use this sample Google account
      </Button>
    </div>
  );
}
