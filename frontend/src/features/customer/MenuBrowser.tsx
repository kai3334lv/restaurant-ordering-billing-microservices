// The menu with its search box, category and diet buttons, and sort list.

import { useId } from 'react';
import { Button, EmptyState, TextField } from '../../design-system';
import type { Menu, MenuItem } from '../../lib/api/schemas';
import { DishCard } from './DishCard';
import {
  defaultQuery,
  isBrowsing,
  menuSections,
  type DietFilter,
  type MenuQuery,
  type SortOrder,
} from './menuView';
import styles from './MenuBrowser.module.css';

const dietChoices: [DietFilter, string][] = [
  ['ALL', 'All'],
  ['VEG', 'Veg'],
  ['NON_VEG', 'Non-veg'],
];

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
  const highlights: [string, MenuItem[]][] = [
    ['Featured', menu.items.filter((item) => item.featured)],
    ['Popular', menu.items.filter((item) => item.popular)],
  ];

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
        <TextField
          label="Search the menu"
          type="search"
          value={query.search}
          onChange={(event) => change({ search: event.target.value })}
        />

        <div className={styles.row} role="group" aria-label="Category">
          {[{ id: null, name: 'All' }, ...menu.categories].map((category) => (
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

        <div className={styles.row} role="group" aria-label="Diet">
          {dietChoices.map(([value, label]) => (
            <Button
              key={value}
              variant={query.diet === value ? 'primary' : 'secondary'}
              aria-pressed={query.diet === value}
              onClick={() => change({ diet: value })}
            >
              {label}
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

      {isBrowsing(query) &&
        highlights.map(
          ([title, items]) =>
            items.length > 0 && (
              <section key={title} aria-label={title}>
                <h2 className={styles.heading}>{title}</h2>
                {dishes(items, 3)}
              </section>
            ),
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
              <Button variant="secondary" onClick={() => onQueryChange(() => defaultQuery)}>
                Clear search and filters
              </Button>
            }
          />
        )}
      </section>
    </>
  );
}
