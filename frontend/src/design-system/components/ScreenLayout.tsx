// The frame around every screen: the title bar and the main area.

import { useEffect, type ReactNode } from 'react';
import styles from './ScreenLayout.module.css';

interface ScreenLayoutProps {
  title: string;
  /** Narrow suits phones; wide suits monitors; full uses the whole screen (TV). */
  width?: 'narrow' | 'wide' | 'full';
  theme?: 'light' | 'tv';
  children: ReactNode;
}

export function ScreenLayout({
  title,
  width = 'wide',
  theme = 'light',
  children,
}: ScreenLayoutProps) {
  // Puts the screen name in the browser tab.
  useEffect(() => {
    document.title = `${title} · Restaurant ordering`;
  }, [title]);

  return (
    <div className={styles.screen} data-theme={theme}>
      <header className={styles.header}>
        <h1 className={styles.title}>{title}</h1>
      </header>
      <main className={[styles.main, styles[width]].join(' ')}>{children}</main>
    </div>
  );
}
