// What every customer page receives from the frame around it.

import { useOutletContext } from 'react-router';
import type { TableSession } from '../../lib/api/schemas';
import type { Cart } from './cart';
import type { MenuQuery } from './menuView';

export interface CustomerContext {
  session: TableSession;
  cart: Cart;
  /** Kept here so that the search and filters survive opening a dish and coming back. */
  menuQuery: MenuQuery;
  setMenuQuery: (change: (old: MenuQuery) => MenuQuery) => void;
  /** The address of this table's menu, for links. */
  base: string;
}

export const useCustomer = () => useOutletContext<CustomerContext>();
