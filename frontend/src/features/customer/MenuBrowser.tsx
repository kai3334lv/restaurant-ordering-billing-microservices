// The menu with its veg / non-veg switch, search box, category buttons and sort list.

import { useId } from 'react';
import { Button, EmptyState, Switch, TextField } from '../../design-system';
import type { Menu, MenuItem } from '../../lib/api/schemas';
import { DishCard } from './DishCard';
import { defaultQuery, isBrowsing, menuSections, type MenuQuery, type SortOrder } from './menuView';
import styles from './MenuBrowser.module.css';

const sortChoices: [SortOrder, string][] = [
  ['menu', 'Menu order'],
  ['price-low', 'Price: low to high'],
  ['price-high', 'Price: high to low'],
  ['name', 'Name'],
];

interface MenuBrowserProps {
  menu: Menu;
  currency: string;
  /** The address of this table's menu, for links to dishes. */
  base: string;
  /** What the customer has typed and chosen. */
  query: MenuQuery;
  onQueryChange: (change: (old: MenuQuery) => MenuQuery) => void;
}

export function MenuBrowser({ menu, currency, base, query, onQueryChange }: MenuBrowserProps) {
  const sortId = useId();
  const change = (values: Partial<MenuQuery>) => onQueryChange((old) => ({ ...old, ...values }));

  const sections = menuSections(menu, query);
  const ofDiet = menu.items.filter((item) => item.diet === query.diet);
  // Featured and popular dishes together, so that the row is not left half empty.
  const favourites = ofDiet.filter((item) => item.featured || item.popular);
  // Only categories that have something on this side of the switch.
  const categories = menu.categories.filter((category) =>
    ofDiet.some((item) => item.categoryId === category.id),
  );
  const otherDiet = query.diet === 'VEG' ? 'NON_VEG' : 'VEG';
  const elsewhere =
    sections.length === 0 && menuSections(menu, { ...query, diet: otherDiet }).length > 0;

  if (menu.items.length === 0) {
    return <EmptyState title="The menu is empty" description="Please ask a member of staff." />;
  }

  const dishes = (items: MenuItem[], headingLevel: 3 | 4) => (
    <ul className={styles.dishes}>
      {items.map((item) => (
        <li key={item.id}>
          <DishCard
            item={item}
            currency={currency}
            headingLevel={headingLevel}
            to={`${base}/dish/${encodeURIComponent(item.id)}`}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <div className={styles.controls} role="search">
        <Switch
          tone="diet"
          label="Non-veg dishes"
          offText="Veg"
          onText="Non-veg"
          checked={query.diet === 'NON_VEG'}
          // The chosen category may not exist on the other side, so it goes back to All.
          onChange={(nonVeg) => change({ diet: nonVeg ? 'NON_VEG' : 'VEG', categoryId: null })}
        />

        <TextField
          label="Search the menu"
          type="search"
          value={query.search}
          onChange={(event) => change({ search: event.target.value })}
        />

        <div className={styles.row} role="group" aria-label="Category">
          {[{ id: null, name: 'All' }, ...categories].map((category) => (
            <Button
              key={category.id ?? 'all'}
              variant={query.categoryId === category.id ? 'primary' : 'secondary'}
              aria-pressed={query.categoryId === category.id}
              onClick={() => change({ categoryId: category.id })}
            >
              {category.name}
            </Button>
          ))}
        </div>

        <div className={styles.sort}>
          <label htmlFor={sortId}>Sort by</label>
          <select
            id={sortId}
            className={styles.select}
            value={query.sort}
            onChange={(event) => change({ sort: event.target.value as SortOrder })}
          >
            {sortChoices.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isBrowsing(query) && favourites.length > 0 && (
        <section aria-label="Favourites">
          <h2 className={styles.heading}>Favourites</h2>
          {dishes(favourites, 3)}
        </section>
      )}

      <section aria-label="Menu">
        <h2 className={styles.heading}>Menu</h2>
        {sections.map((section) => (
          <section key={section.id} aria-label={section.name}>
            <h3 className={styles.category}>{section.name}</h3>
            {dishes(section.items, 4)}
          </section>
        ))}
        {sections.length === 0 && (
          <EmptyState
            title="No dishes match"
            action={
              elsewhere ? (
                <Button variant="secondary" onClick={() => change({ diet: otherDiet })}>
                  Look in {otherDiet === 'VEG' ? 'veg' : 'non-veg'} dishes
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => onQueryChange(() => defaultQuery)}>
                  Clear search and filters
                </Button>
              )
            }
          />
        )}
      </section>
    </>
  );
}
