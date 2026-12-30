/** Searching, filtering and sorting happen on the phone: the contract sends the whole menu. */
import type { Menu, MenuItem } from '../../lib/api/schemas';

export type DietFilter = 'ALL' | MenuItem['diet'];
export type SortOrder = 'menu' | 'price-low' | 'price-high' | 'name';

export interface MenuQuery {
  search: string;
  categoryId: string | null;
  diet: DietFilter;
  sort: SortOrder;
}

export const defaultQuery: MenuQuery = {
  search: '',
  categoryId: null,
  diet: 'ALL',
  sort: 'menu',
};

export interface MenuSection {
  id: string;
  name: string;
  items: MenuItem[];
}

const compare: Record<Exclude<SortOrder, 'menu'>, (a: MenuItem, b: MenuItem) => number> = {
  'price-low': (a, b) => a.price - b.price,
  'price-high': (a, b) => b.price - a.price,
  name: (a, b) => a.name.localeCompare(b.name),
};

/** Dishes grouped by category, in the restaurant's category order. Empty categories are left out. */
export function menuSections(menu: Menu, query: MenuQuery): MenuSection[] {
  // Split the search into words. A dish must contain every one of them.
  const words = query.search.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches = (item: MenuItem) => {
    if (query.diet !== 'ALL' && item.diet !== query.diet) return false;
    const text = `${item.name} ${item.description ?? ''}`.toLocaleLowerCase();
    return words.every((word) => text.includes(word));
  };

  return menu.categories
    .filter((category) => query.categoryId === null || category.id === query.categoryId)
    .map((category) => {
      const items = menu.items.filter((item) => item.categoryId === category.id && matches(item));
      if (query.sort !== 'menu') items.sort(compare[query.sort]);
      return { id: category.id, name: category.name, items };
    })
    .filter((section) => section.items.length > 0);
}

/** Featured and popular rows are shown only while the customer is not narrowing the menu. */
export function isBrowsing(query: MenuQuery): boolean {
  return query.search.trim() === '' && query.categoryId === null && query.diet === 'ALL';
}
