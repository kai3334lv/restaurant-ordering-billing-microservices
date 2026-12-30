// The veg / non-veg symbol used on Indian menus: a dot or a triangle in a square.

import styles from './DietMark.module.css';

export function DietMark({ diet }: { diet: 'VEG' | 'NON_VEG' }) {
  const veg = diet === 'VEG';
  return (
    <span
      className={`${styles.mark} ${veg ? styles.veg : styles.nonVeg}`}
      role="img"
      aria-label={veg ? 'Veg' : 'Non-veg'}
    />
  );
}
