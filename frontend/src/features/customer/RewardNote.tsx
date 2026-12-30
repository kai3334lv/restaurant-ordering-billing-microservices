// The one line about the sign-in discount. Signing in is never needed to order.

import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { getReward } from '../../lib/api/auth';
import { useCustomer } from './context';
import { rewardKey } from './queries';
import styles from './SignIn.module.css';

export function useReward() {
  const { sessionId } = useCustomer().session;
  return useQuery({
    queryKey: rewardKey(sessionId),
    queryFn: ({ signal }) => getReward(sessionId, signal),
  });
}

export function RewardNote() {
  const { base } = useCustomer();
  const reward = useReward().data;
  if (!reward) return null;
  const { percent, uses, remaining } = reward;

  return (
    <p className={styles.note}>
      {remaining === null && `${percent}% discount if signed in. `}
      {remaining !== null &&
        (remaining > 0
          ? `Signed in: ${percent}% off, ${remaining} of ${uses} left. `
          : `Signed in. You have used your ${uses} discounts here. `)}
      <Link to={`${base}/sign-in`}>{remaining === null ? 'Sign in' : 'Your account'}</Link>
    </p>
  );
}
