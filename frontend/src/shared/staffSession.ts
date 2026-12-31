// Who is signed in, and signing out: the same on every screen that staff sign in to.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../design-system';
import { userMessage } from '../lib/api';
import { getStaffSession, signOutStaff } from '../lib/api/staffAuth';

/** How often to check that the sign-in has not ended. */
const CHECK_MS = 30_000;

export function useStaffSession() {
  return useQuery({
    queryKey: ['staff', 'me'],
    queryFn: ({ signal }) => getStaffSession(signal),
    refetchInterval: CHECK_MS,
  });
}

export function useSignOut() {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: signOutStaff,
    onSuccess: () => {
      // Forget the lists, so that the next person to sign in starts afresh.
      client.setQueryData(['staff', 'me'], null);
      client.removeQueries({ queryKey: ['owner'] });
      client.removeQueries({ queryKey: ['admin'] });
    },
    onError: (error) => toast({ message: userMessage(error), tone: 'danger' }),
  });
}
