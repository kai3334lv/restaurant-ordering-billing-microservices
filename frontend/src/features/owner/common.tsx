// Pieces every tab of the owner dashboard uses: loading, making changes and confirming them.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Button, EmptyState, Modal, Spinner, useToast } from '../../design-system';
import { errorCode, userMessage } from '../../lib/api';
import { isSwitchedOff, SwitchedOff } from '../../shared/SwitchedOff';
import styles from './Owner.module.css';

const REFRESH_MS = 10_000;
/** The API gives no currency to the owner yet; the restaurants so far work in rupees. */
export const CURRENCY = 'INR';

/** A list from the backend, loaded again every few seconds so that new orders show up. */
export function useOwnerData<T>(
  name: string,
  load: (signal: AbortSignal) => Promise<T>,
  /** Keep loading while another tab or app is in front, for lists that ring. */
  inBackground = false,
) {
  return useQuery({
    queryKey: ['owner', name],
    queryFn: ({ signal }) => load(signal),
    refetchInterval: REFRESH_MS,
    refetchIntervalInBackground: inBackground,
  });
}

const refusals: Record<string, string> = {
  ORDER_NOT_CANCELLABLE: 'The kitchen has started cooking this order.',
  VERSION_CONFLICT: 'This order has just changed. Check it and try again.',
  PAYMENT_ALREADY_PENDING: 'A payment is being made for this order. Finish it under Money first.',
  BILL_ALREADY_PAID: 'This bill is already paid.',
  NOTHING_TO_REFUND: 'There is nothing left to refund on this bill.',
  CARD_PAYMENT_PENDING: 'This table is paying by card. Wait for that to finish or fail.',
  TABLE_EXISTS: 'There is already a table with that name.',
  TABLE_IN_USE: 'This table has a bill that is not paid yet.',
  STORAGE_FULL: 'There is no room left to save this.',
  VALIDATION_FAILED: 'Check what you typed and try again.',
};

export const problem = (error: unknown) => refusals[errorCode(error) ?? ''] ?? userMessage(error);

/**
 * Runs one change, says why if it is refused, then loads every list again. `quiet` is for a pop-up
 * that says why itself.
 */
export function useOwnerAction({ quiet = false } = {}) {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (change: () => Promise<unknown>) => change(),
    onError: (error) => {
      if (!quiet) toast({ message: problem(error), tone: 'danger' });
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['owner'] }),
  });
}

interface LoadedProps<T> {
  query: { data: T | undefined; error: unknown; isPending: boolean; refetch: () => unknown };
  children: (data: T) => ReactNode;
}

/** Waits for a list, or says that there is nothing to connect to. */
export function Loaded<T>({ query, children }: LoadedProps<T>) {
  // Before the old list, which must not stay up.
  if (isSwitchedOff(query.error)) return <SwitchedOff />;
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isPending) return <Spinner />;
  return (
    <EmptyState
      title="Not connected yet"
      description="This will work once the backend exists."
      action={<Quiet onClick={() => void query.refetch()}>Try again</Quiet>}
    />
  );
}

const PAGE = 20;

/**
 * A list that can grow all day. It shows the first few and keeps the rest behind a button, so that
 * the dashboard stays quick on a cheap tablet.
 */
export function LongList<T>({
  items,
  row,
  always = () => false,
}: {
  /** Newest first. */
  items: T[];
  row: (item: T) => ReactNode;
  /** Items that are shown however far down they are, because someone still has to act on them. */
  always?: (item: T) => boolean;
}) {
  const [limit, setLimit] = useState(PAGE);
  const others = items.filter((item) => !always(item));
  const behind = new Set(others.slice(limit));
  return (
    <>
      <ul className={styles.list}>{items.filter((item) => !behind.has(item)).map(row)}</ul>
      {behind.size > 0 && (
        <Quiet onClick={() => setLimit(limit + PAGE)}>
          Show {Math.min(behind.size, PAGE)} more
        </Quiet>
      )}
    </>
  );
}

/** A small text button, so that rows of actions stay light. */
export function Quiet({
  children,
  onClick,
  danger = false,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
  /** Says more than the visible word, for screen readers. */
  label?: string;
}) {
  return (
    <button
      type="button"
      className={danger ? `${styles.quiet} ${styles.danger}` : styles.quiet}
      aria-label={label}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export interface Question {
  title: string;
  message: string;
  answer: string;
  run: () => Promise<unknown>;
}

/** Asks once before anything that cannot be taken back. */
export function Confirm({ question, onClose }: { question: Question | null; onClose: () => void }) {
  const action = useOwnerAction();
  return (
    <Modal
      open={question !== null}
      title={question?.title ?? ''}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Keep it as it is
          </Button>
          <Button
            variant="danger"
            loading={action.isPending}
            onClick={() => question && action.mutate(question.run, { onSettled: onClose })}
          >
            {question?.answer}
          </Button>
        </>
      }
    >
      <p>{question?.message}</p>
    </Modal>
  );
}
