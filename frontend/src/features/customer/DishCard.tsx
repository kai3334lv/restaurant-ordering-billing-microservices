// One dish on the menu, two to a row: picture beside the name, veg symbol at the bottom right.

import { Link } from 'react-router';
import { Card, DietMark, StatusBadge } from '../../design-system';
import type { MenuItem } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import styles from './DishCard.module.css';

interface DishCardProps {
  item: MenuItem;
  currency: string;
  /** Depends on what the card sits under, so that heading levels are never skipped. */
  headingLevel: 3 | 4;
  /** The dish's own page. */
  to: string;
}

/** The whole card can be tapped; the link itself is the dish name. */
export function DishCard({ item, currency, headingLevel, to }: DishCardProps) {
  const Heading = `h${headingLevel}` as const;

  return (
    <Card className={styles.card}>
      <div className={styles.head}>
        {item.imageUrl ? (
          <img className={styles.image} src={item.imageUrl} alt="" loading="lazy" />
        ) : (
          // No photo yet: an empty plate.
          <span className={`${styles.image} ${styles.plate}`} aria-hidden="true" />
        )}
        <Heading className={styles.name}>
          <Link className={styles.link} to={to}>
            {item.name}
          </Link>
        </Heading>
      </div>
      {item.description && <p className={styles.description}>{item.description}</p>}
      {item.optionGroups.length > 0 && <p className={styles.meta}>Customisable</p>}
      {item.dietaryTags.length > 0 && <p className={styles.meta}>{item.dietaryTags.join(' · ')}</p>}
      {!item.available && <StatusBadge label="Sold out" />}
      <div className={styles.foot}>
        <p className={styles.price}>{formatMoney(item.price, currency)}</p>
        <DietMark diet={item.diet} />
      </div>
    </Card>
  );
}
