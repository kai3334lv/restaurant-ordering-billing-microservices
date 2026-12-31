// The kitchen screens and TVs that may show this restaurant's orders: add one, or remove one.

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useToast } from '../../design-system';
import { userMessage } from '../../lib/api';
import { createPairingCode, getDevices, removeDevice } from '../../lib/api/owner';
import type { DeviceKind, PairingCode } from '../../lib/api/schemas';
import { useNow } from '../../shared/useNow';
import { Confirm, Loaded, Quiet, useOwnerData, type Question } from './common';
import styles from './Owner.module.css';

const names: Record<DeviceKind, string> = { KITCHEN: 'kitchen screen', DISPLAY: 'TV screen' };

/** A code that is on show, and how many screens of that kind there were when it was made. */
type Shown = PairingCode & { kind: DeviceKind; before: number };

export function ScreensList() {
  const query = useOwnerData('devices', getDevices);
  const toast = useToast();
  const [shown, setShown] = useState<Shown | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const now = useNow();
  const ask = useMutation({
    mutationFn: async ({ kind, before }: { kind: DeviceKind; before: number }) => ({
      ...(await createPairingCode(kind)),
      kind,
      before,
    }),
    onSuccess: setShown,
    onError: (error) => toast({ message: userMessage(error), tone: 'danger' }),
  });

  return (
    <Loaded query={query}>
      {({ devices }) => {
        const count = (kind: DeviceKind) => devices.filter((one) => one.kind === kind).length;
        // The code goes away once a screen has used it, or after it expires.
        const code =
          shown && count(shown.kind) <= shown.before && Date.parse(shown.expiresAt) > now
            ? shown
            : null;

        return (
          <>
            <h2 className={styles.heading}>Screens</h2>
            {devices.length === 0 && (
              <p className={styles.muted}>No kitchen screen or TV is paired yet.</p>
            )}
            <ul className={styles.list}>
              {devices.map((device) => (
                <li key={device.id} className={styles.item}>
                  <div className={styles.main}>
                    <p className={styles.name}>{device.name}</p>
                    <p className={styles.muted}>
                      Added {new Date(device.pairedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className={styles.actions}>
                    <Quiet
                      danger
                      label={`Remove ${device.name}`}
                      onClick={() =>
                        setQuestion({
                          title: `Remove ${device.name}?`,
                          message: 'It stops showing orders until it is paired again.',
                          answer: 'Remove',
                          run: () => removeDevice(device.id),
                        })
                      }
                    >
                      Remove
                    </Quiet>
                  </div>
                </li>
              ))}
            </ul>
            <div className={styles.head}>
              {(['KITCHEN', 'DISPLAY'] as const).map((kind) => (
                <Quiet key={kind} onClick={() => ask.mutate({ kind, before: count(kind) })}>
                  Add a {names[kind]}
                </Quiet>
              ))}
            </div>
            <div role="status">
              {code && (
                <>
                  <p>Type this code on the {names[code.kind]}:</p>
                  <p className={styles.pairingCode}>{code.code}</p>
                  <p className={styles.muted}>It works once, for 10 minutes.</p>
                </>
              )}
            </div>
            <Confirm question={question} onClose={() => setQuestion(null)} />
          </>
        );
      }}
    </Loaded>
  );
}
