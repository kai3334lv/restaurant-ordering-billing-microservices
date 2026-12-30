// Shown when something fails, with an optional "Try again" button.

import { Button } from './Button';
import styles from './State.module.css';

interface ErrorStateProps {
  title?: string;
  description: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Something went wrong',
  description,
  onRetry,
}: ErrorStateProps) {
  return (
    <div className={[styles.state, styles.error].join(' ')} role="alert">
      <span className={styles.icon} aria-hidden="true">
        ⚠
      </span>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.description}>{description}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
