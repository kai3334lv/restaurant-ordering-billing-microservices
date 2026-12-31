// The first page after scanning: the restaurant, the table and the menu.

import { ScreenLayout, Spinner } from '../../design-system';
import { CartBar } from './CartBar';
import { useCustomer } from './context';
import { CurrentOrders } from './CurrentOrders';
import { MenuBrowser } from './MenuBrowser';
import { Problem } from './Problem';
import { useMenu } from './queries';
import { RestaurantHeader } from './RestaurantHeader';
import { RewardNote } from './RewardNote';

export function MenuPage() {
  const { session, menuQuery, setMenuQuery, base } = useCustomer();
  const menu = useMenu();

  return (
    <ScreenLayout title={`Welcome to ${session.restaurant.name}`} width="narrow">
      <RestaurantHeader session={session} />
      <RewardNote />
      <CurrentOrders />
      {menu.isPending && <Spinner label="Loading the menu" />}
      {menu.isError && !menu.data && (
        <Problem error={menu.error} onRetry={() => void menu.refetch()} />
      )}
      {menu.data && (
        <MenuBrowser menu={menu.data} base={base} query={menuQuery} onQueryChange={setMenuQuery} />
      )}
      <CartBar />
    </ScreenLayout>
  );
}
