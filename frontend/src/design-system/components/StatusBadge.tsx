import styles from './StatusBadge.module.css';

/** Visual tones only. Real status names and their mapping will come from the backend contract. */
export type StatusTone = 'neutral' | 'active' | 'done' | 'danger';

const icons: Record<StatusTone, string> = {
  neutral: '○',
  active: '◐',
  done: '✓',
  danger: '!',
};

interface StatusBadgeProps {
  tone?: StatusTone;
  label: string;
}

/** Always shows an icon and a word, so status never depends on colour alone. */
export function StatusBadge({ tone = 'neutral', label }: StatusBadgeProps) {
  return (
    <span className={[styles.badge, styles[tone]].join(' ')} data-tone={tone}>
      <span aria-hidden="true">{icons[tone]}</span>
      {label}
    </span>
  );
}
