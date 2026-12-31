import { StatusBadge } from '../../design-system';
import type { TableSession } from '../../lib/api/schemas';
import styles from './RestaurantHeader.module.css';

/** The page title welcomes by name; this shows the logo, the table and the rest of the profile. */
export function RestaurantHeader({ session }: { session: TableSession }) {
  const { restaurant, table } = session;

  return (
    <div className={styles.header}>
      {restaurant.coverImageUrl && (
        <img className={styles.cover} src={restaurant.coverImageUrl} alt="" />
      )}
      {/* The name is in the title above, so the picture needs no words of its own. */}
      {restaurant.logoUrl && <img className={styles.logo} src={restaurant.logoUrl} alt="" />}
      <div className={styles.table}>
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
