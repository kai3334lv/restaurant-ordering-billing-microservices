// One dish on the menu, two to a row: its name, with the veg symbol at the bottom right.

import { Link } from 'react-router';
import { Card, DietMark, StatusBadge } from '../../design-system';
import type { MenuItem } from '../../lib/api/schemas';
import styles from './DishCard.module.css';

interface DishCardProps {
  item: MenuItem;
  /** Depends on what the card sits under, so that heading levels are never skipped. */
  headingLevel: 3 | 4;
  /** The dish's own page, which has the price and the choices. */
  to: string;
}

/** The whole card can be tapped; the link itself is the dish name. */
export function DishCard({ item, headingLevel, to }: DishCardProps) {
  const Heading = `h${headingLevel}` as const;

  return (
    <Card className={styles.card}>
      <Heading className={styles.name}>
        <Link className={styles.link} to={to}>
          {item.name}
        </Link>
      </Heading>
      <div className={styles.foot}>
        {!item.available && <StatusBadge label="Sold out" />}
        <DietMark diet={item.diet} />
      </div>
    </Card>
  );
}
