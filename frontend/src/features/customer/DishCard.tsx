// One dish on the menu: picture, name, veg or non-veg, description and price.

import { Link } from 'react-router';
import { Card, StatusBadge } from '../../design-system';
import type { MenuItem } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { dietLabels } from './diet';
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
  const diet = dietLabels[item.diet];
  const Heading = `h${headingLevel}` as const;

  return (
    <Card className={styles.card}>
      {item.imageUrl ? (
        <img className={styles.image} src={item.imageUrl} alt="" loading="lazy" />
      ) : (
        <span className={styles.image} aria-hidden="true">
          {item.name.charAt(0)}
        </span>
      )}
      <div className={styles.body}>
        <Heading className={styles.name}>
          <Link className={styles.link} to={to}>
            {item.name}
          </Link>
        </Heading>
        <p className={styles.meta}>
          <span aria-hidden="true">{diet.mark}</span> {diet.label}
          {item.optionGroups.length > 0 && ' · Customisable'}
        </p>
        {item.description && <p className={styles.description}>{item.description}</p>}
        {item.dietaryTags.length > 0 && (
          <p className={styles.meta}>{item.dietaryTags.join(' · ')}</p>
        )}
        <p className={styles.price}>{formatMoney(item.price, currency)}</p>
        {!item.available && <StatusBadge label="Sold out" />}
      </div>
    </Card>
  );
}
