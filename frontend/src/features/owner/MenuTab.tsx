// The menu: add, change and remove dishes, and choose which are served today.

import { useState } from 'react';
import { Button, DietMark, Switch } from '../../design-system';
import { deleteDish, getOwnerMenu, setOnToday } from '../../lib/api/owner';
import type { OwnerDish } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { Confirm, Loaded, Quiet, useOwnerAction, useOwnerData, type Question } from './common';
import { DishForm } from './DishForm';
import styles from './Owner.module.css';

export function MenuTab({ currency }: { currency: string }) {
  const query = useOwnerData('menu', getOwnerMenu);
  const action = useOwnerAction();
  const [question, setQuestion] = useState<Question | null>(null);
  /** The dish being edited, `'new'` when adding one, or nothing when showing the list. */
  const [editing, setEditing] = useState<OwnerDish | 'new' | null>(null);

  const row = (dish: OwnerDish) => (
    <li key={dish.id} className={styles.item}>
      {dish.imageUrl ? (
        <img className={styles.thumb} src={dish.imageUrl} alt="" />
      ) : (
        <span className={styles.thumb} />
      )}
      <div className={styles.main}>
        <p className={styles.name}>
          <DietMark diet={dish.diet} />
          {dish.name}
        </p>
        <p className={styles.muted}>
          {formatMoney(dish.price, currency)}
          {!dish.onToday && ' · Not on today'}
        </p>
      </div>
      <div className={styles.actions}>
        <Switch
          checked={dish.onToday}
          label={`${dish.name} on today’s menu`}
          onChange={(on) => action.mutate(() => setOnToday(dish.id, on))}
        />
        <Quiet label={`Edit ${dish.name}`} onClick={() => setEditing(dish)}>
          Edit
        </Quiet>
        <Quiet
          danger
          label={`Remove ${dish.name}`}
          onClick={() =>
            setQuestion({
              title: `Remove ${dish.name}?`,
              message: 'It leaves the menu for good. To hide it just for today, use its switch.',
              answer: 'Remove dish',
              run: () => deleteDish(dish.id),
            })
          }
        >
          Remove
        </Quiet>
      </div>
    </li>
  );

  return (
    <Loaded query={query}>
      {({ categories, items }) => {
        if (editing) {
          return (
            <DishForm
              dish={editing === 'new' ? undefined : editing}
              categories={categories}
              onDone={() => setEditing(null)}
            />
          );
        }
        return (
          <>
            <div className={styles.head}>
              <p>
                {items.filter((dish) => dish.onToday).length} of {items.length} dishes on today
              </p>
              <Button onClick={() => setEditing('new')}>Add a dish</Button>
            </div>
            {categories.map((category) => {
              const dishes = items.filter((dish) => dish.categoryId === category.id);
              if (dishes.length === 0) return null;
              return (
                <section key={category.id}>
                  <h2 className={styles.heading}>{category.name}</h2>
                  <ul className={styles.list}>{dishes.map(row)}</ul>
                </section>
              );
            })}
            <Confirm question={question} onClose={() => setQuestion(null)} />
          </>
        );
      }}
    </Loaded>
  );
}
