// The first page after scanning: the restaurant, the table and the menu.

import { ScreenLayout, Spinner } from '../../design-system';
import { CartBar } from './CartBar';
import { useCustomer } from './context';
import { CurrentOrders } from './CurrentOrders';
import { MenuBrowser } from './MenuBrowser';
import { Problem } from './Problem';
import { useMenu } from './queries';
import { RestaurantHeader } from './RestaurantHeader';

export function MenuPage() {
  const { session, menuQuery, setMenuQuery, base } = useCustomer();
  const menu = useMenu();

  return (
    <ScreenLayout title={session.restaurant.name} width="narrow">
      <RestaurantHeader session={session} />
      <CurrentOrders />
      {menu.isPending && <Spinner label="Loading the menu" />}
      {menu.isError && !menu.data && (
        <Problem error={menu.error} onRetry={() => void menu.refetch()} />
      )}
      {menu.data && (
        <MenuBrowser
          menu={menu.data}
          currency={session.restaurant.currency}
          base={base}
          query={menuQuery}
          onQueryChange={setMenuQuery}
        />
      )}
      <CartBar />
    </ScreenLayout>
  );
}
