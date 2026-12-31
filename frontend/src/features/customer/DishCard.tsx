// One dish on the menu, two to a row: name and price, with the veg symbol at the bottom right.

import { Link } from 'react-router';
import { Card, DietMark, StatusBadge } from '../../design-system';
import type { MenuItem } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { useCustomer } from './context';
import styles from './DishCard.module.css';

interface DishCardProps {
  item: MenuItem;
  /** Depends on what the card sits under, so that heading levels are never skipped. */
  headingLevel: 3 | 4;
  /** The dish's own page, which has the choices. */
  to: string;
}

/** The whole card can be tapped; the link itself is the dish name. */
export function DishCard({ item, headingLevel, to }: DishCardProps) {
  const Heading = `h${headingLevel}` as const;
  const { currency } = useCustomer().session.restaurant;
  // Where a choice that has to be made can cost more, the price shown is only where it starts.
  const starts = item.optionGroups.some(
    (group) => group.minSelect > 0 && group.options.some((option) => option.priceDelta > 0),
  );

  return (
    <Card className={styles.card}>
      <Heading className={styles.name}>
        <Link className={styles.link} to={to}>
          {item.name}
        </Link>
      </Heading>
      <p className={styles.price}>
        {starts && 'From '}
        {formatMoney(item.price, currency)}
      </p>
      <div className={styles.foot}>
        {!item.available && <StatusBadge label="Sold out" />}
        <DietMark diet={item.diet} />
      </div>
    </Card>
  );
}
