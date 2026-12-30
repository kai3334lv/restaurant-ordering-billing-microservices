// Sign-in for the discount: a phone number and a Google account, both checked the first time.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Button, ButtonLink, ScreenLayout, Spinner, TextField } from '../../design-system';
import { errorCode, userMessage } from '../../lib/api';
import { getMe, sendCode, signInWithGoogle, signOut, verifyCode } from '../../lib/api/auth';
import type { Me } from '../../lib/api/schemas';
import { GoogleButton } from '../../lib/auth/google';
import { useCustomer } from './context';
import { meKey, quotesKey, rewardKey } from './queries';
import { useReward } from './RewardNote';
import styles from './SignIn.module.css';

const problems: Record<string, string> = {
  VALIDATION_FAILED: 'Type a 10-digit mobile number.',
  OTP_INVALID: 'That code is not right. Check it and try again.',
  OTP_EXPIRED: 'That code is too old. Send a new one.',
  IDENTITY_IN_USE: 'This phone number is already used with a different Google account.',
  SIGN_IN_FAILED: 'Google sign-in did not work. Please try again.',
};

export function SignInPage() {
  const { session, base } = useCustomer();
  const { sessionId } = session;
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: meKey, queryFn: getMe });
  const reward = useReward().data;
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);

  /** Prices depend on who is signed in, so old ones are thrown away. */
  const apply = (next: Me) => {
    queryClient.setQueryData(meKey, next);
    queryClient.removeQueries({ queryKey: quotesKey(sessionId) });
    void queryClient.invalidateQueries({ queryKey: rewardKey(sessionId) });
  };
  const step = useMutation({ mutationFn: (run: () => Promise<Me | void>) => run() });
  const act = (run: () => Promise<Me>) => step.mutate(run, { onSuccess: (next) => apply(next!) });

  const send = (event: FormEvent) => {
    event.preventDefault();
    step.mutate(() => sendCode(phone), {
      onSuccess: () => {
        setSentTo(phone);
        setCode('');
      },
    });
  };
  const verify = (event: FormEvent) => {
    event.preventDefault();
    act(() => verifyCode(sentTo!, code.trim()));
  };

  const problem = step.error && (problems[errorCode(step.error) ?? ''] ?? userMessage(step.error));
  const done = (text: string) => (
    <p>
      <span aria-hidden="true">✓ </span>
      {text}
    </p>
  );

  return (
    <ScreenLayout title="Sign in" width="narrow">
      <ButtonLink to={base} variant="secondary" className={styles.back}>
        Back to the menu
      </ButtonLink>
      {!me.data ? (
        me.isError ? (
          <p role="alert">{userMessage(me.error)}</p>
        ) : (
          <Spinner />
        )
      ) : me.data.signedIn ? (
        <div className={styles.stack}>
          {done(`Phone ${me.data.phone}`)}
          {done(me.data.email ?? '')}
          {reward && reward.remaining !== null && (
            <p role="status">
              You are signed in. {reward.remaining} of {reward.uses} discounts of {reward.percent}%
              left at this restaurant.
            </p>
          )}
          <ButtonLink to={`${base}/cart`}>Go to your cart</ButtonLink>
          <Button variant="secondary" loading={step.isPending} onClick={() => act(signOut)}>
            Sign out
          </Button>
        </div>
      ) : (
        <div className={styles.stack}>
          <p>
            {reward
              ? `Get ${reward.percent}% off your first ${reward.uses} paid orders here. `
              : ''}
            The first time, we check your phone number and your Google account. You can also order
            without signing in.
          </p>

          <h2 className={styles.step}>Phone number</h2>
          {me.data.phone ? (
            done(`Phone ${me.data.phone} checked`)
          ) : (
            <>
              <form className={styles.stack} onSubmit={send}>
                <TextField
                  label="Mobile number"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
                <Button type="submit" variant="secondary" loading={step.isPending}>
                  {sentTo ? 'Send a new code' : 'Send code'}
                </Button>
              </form>
              {sentTo && (
                <form className={styles.stack} onSubmit={verify}>
                  <TextField
                    label={`Code sent to ${sentTo}`}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                  />
                  <Button type="submit" loading={step.isPending}>
                    Check code
                  </Button>
                </form>
              )}
            </>
          )}

          <h2 className={styles.step}>Google account</h2>
          {me.data.needsGoogle && (
            <p role="status">It has been a while, so please choose your Google account too.</p>
          )}
          {me.data.email ? (
            done(`${me.data.email} checked`)
          ) : (
            <GoogleButton
              disabled={step.isPending}
              onCredential={(credential) => act(() => signInWithGoogle(credential))}
            />
          )}

          {problem && (
            <p className={styles.error} role="alert">
              <span aria-hidden="true">⚠ </span>
              {problem}
            </p>
          )}
          {(me.data.phone || me.data.email) && (
            <Button variant="secondary" onClick={() => act(signOut)}>
              Start again
            </Button>
          )}
          <p className={styles.small}>
            Your number and Google account are kept so that the discounts can be counted. The
            restaurant does not see them.
          </p>
        </div>
      )}
    </ScreenLayout>
  );
}
