// Small notifications at the bottom of the screen ("toasts").

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ToastContext, type ShowToast, type ToastOptions } from './toastContext';
import styles from './Toast.module.css';

const AUTO_DISMISS_MS = 5000;

interface ToastItem extends ToastOptions {
  id: number;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  // Any screen calls show() through useToast() to add a notification.
  const show = useCallback<ShowToast>((toast) => {
    nextId.current += 1;
    const item = { ...toast, id: nextId.current };
    setToasts((current) => [...current, item]);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={styles.region} aria-live="polite">
        {toasts.map((toast) => (
          <Toast key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function Toast({ toast, onDismiss }: { toast: ToastItem; onDismiss: (id: number) => void }) {
  const isError = toast.tone === 'danger';

  useEffect(() => {
    // Errors stay until the person closes them.
    if (isError) return;
    const timer = setTimeout(() => onDismiss(toast.id), AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [isError, toast.id, onDismiss]);

  return (
    <div className={[styles.toast, isError && styles.danger].filter(Boolean).join(' ')}>
      <span aria-hidden="true">{isError ? '⚠' : 'ℹ'}</span>
      <span className={styles.message}>{toast.message}</span>
      <button type="button" className={styles.close} onClick={() => onDismiss(toast.id)}>
        <span aria-hidden="true">✕</span>
        <span className="visually-hidden">Dismiss notification</span>
      </button>
    </div>
  );
}
