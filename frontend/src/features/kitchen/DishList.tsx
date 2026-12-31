// Marking dishes sold out, and back in stock. Customers see it at once.

import { DietMark, EmptyState, Spinner, Switch } from '../../design-system';
import { setAvailable } from '../../lib/api/kitchen';
import styles from './Kitchen.module.css';
import { useKitchenAction, useKitchenDishes } from './useKitchen';

export function DishList() {
  const query = useKitchenDishes();
  const action = useKitchenAction();

  if (query.isPending) return <Spinner />;
  if (!query.data) return <EmptyState title="Not connected yet" />;

  return (
    <ul className={styles.dishes}>
      {query.data.dishes.map((dish) => (
        <li key={dish.id} className={styles.dish}>
          <span className={styles.dishName}>
            <DietMark diet={dish.diet} />
            {dish.name}
          </span>
          <Switch
            label={`${dish.name} is available`}
            offText="Sold out"
            onText="Available"
            checked={dish.available}
            onChange={(next) => action.mutate(() => setAvailable(dish.id, next))}
          />
        </li>
      ))}
    </ul>
  );
}
