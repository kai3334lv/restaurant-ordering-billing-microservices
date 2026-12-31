// Things every screen needs: server data, pop-up messages and the no-internet warning.

import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ToastProvider } from '../design-system';
import { ConnectionNotice } from './ConnectionNotice';
import { createQueryClient } from './queryClient';

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <ConnectionNotice />
        {children}
      </ToastProvider>
    </QueryClientProvider>
  );
}
