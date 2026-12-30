// Lets any component reach the notification function without passing it down by hand.

import { createContext, useContext } from 'react';

export interface ToastOptions {
  message: string;
  tone?: 'info' | 'danger';
}

export type ShowToast = (toast: ToastOptions) => void;

export const ToastContext = createContext<ShowToast | null>(null);

export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside ToastProvider');
  return show;
}
