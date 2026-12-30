// The strip at the bottom of the menu that leads to the cart.

import { ButtonLink } from '../../design-system';
import { itemCount } from './cart';
import { useCustomer } from './context';
import styles from './Order.module.css';

export function CartBar() {
  const { cart, base } = useCustomer();
  const count = itemCount(cart.lines);
  if (count === 0) return null;

  return (
    <div className={styles.cartBar}>
      <ButtonLink to={`${base}/cart`} size="lg">
        View cart · {count} {count === 1 ? 'item' : 'items'}
      </ButtonLink>
    </div>
  );
}
