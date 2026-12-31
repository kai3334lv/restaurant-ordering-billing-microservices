// The owner, the manager and the platform administrator sign in with email and password.

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button, TextField } from '../design-system';
import { errorCode, userMessage } from '../lib/api';
import { signInStaff } from '../lib/api/staffAuth';
import { signInHint } from '../lib/auth/signInHint';
import { unlockSound } from './sound';
import styles from './StaffSignIn.module.css';

const refusals: Record<string, string> = {
  INVALID_LOGIN: 'That email or password is not right.',
  TOO_MANY_ATTEMPTS: 'Too many tries. Wait a minute and try again.',
};

export function SignIn() {
  const client = useQueryClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [empty, setEmpty] = useState(false);
  const login = useMutation({
    mutationFn: () => signInStaff(email.trim(), password),
    onSuccess: () => {
      // A sign-in that ran out leaves lists behind. The next person must not see them.
      client.removeQueries({ queryKey: ['owner'] });
      client.removeQueries({ queryKey: ['admin'] });
      return client.invalidateQueries({ queryKey: ['staff'] });
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const missing = !email.trim() || !password;
    setEmpty(missing);
    if (missing) return;
    // Browsers only allow sound after a tap: this one lets the dashboard ring later.
    unlockSound();
    login.mutate();
  };

  const problem = empty
    ? 'Type your email and password.'
    : login.isError && (refusals[errorCode(login.error) ?? ''] ?? userMessage(login.error));

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <h2 className={styles.heading}>Sign in</h2>
      <TextField
        label="Email"
        type="email"
        autoComplete="username"
        value={email}
        maxLength={100}
        onChange={(event) => setEmail(event.target.value)}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        value={password}
        maxLength={100}
        onChange={(event) => setPassword(event.target.value)}
      />
      {problem && (
        <p className={styles.error} role="alert">
          {problem}
        </p>
      )}
      <Button type="submit" loading={login.isPending}>
        Sign in
      </Button>
      {signInHint() && <p className={styles.muted}>{signInHint()}</p>}
    </form>
  );
}
