import { StatusBadge } from '../../design-system';
import type { TableSession } from '../../lib/api/schemas';
import styles from './RestaurantHeader.module.css';

/** The restaurant's name is the page title; this shows the rest of its profile and the table. */
export function RestaurantHeader({ session }: { session: TableSession }) {
  const { restaurant, table } = session;

  return (
    <div className={styles.header}>
      {restaurant.coverImageUrl && (
        <img className={styles.cover} src={restaurant.coverImageUrl} alt="" />
      )}
      <div className={styles.identity}>
        {restaurant.logoUrl && <img className={styles.logo} src={restaurant.logoUrl} alt="" />}
        <StatusBadge tone="done" label={`Table ${table.label}`} />
      </div>
      {restaurant.description && <p>{restaurant.description}</p>}
      {(restaurant.address || restaurant.openingHours) && (
        <p className={styles.details}>
          {[restaurant.address, restaurant.openingHours].filter(Boolean).join(' · ')}
        </p>
      )}
      {!restaurant.acceptingOrders && (
        <p className={styles.closed} role="status">
          <span aria-hidden="true">⚠ </span>
          The restaurant is not taking orders right now. You can still look at the menu.
        </p>
      )}
    </div>
  );
}
