// One dish with its options, note and quantity.

import { useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import {
  Button,
  ButtonLink,
  EmptyState,
  ScreenLayout,
  Spinner,
  TextField,
} from '../../design-system';
import type { MenuItem } from '../../lib/api/schemas';
import { formatMoney } from '../../shared/money';
import { useCustomer } from './context';
import { dietLabels } from './diet';
import { chosenIds, isChosen, problems, toggle, type Choices } from './options';
import { Problem } from './Problem';
import { useMenu } from './queries';
import { QuantityPicker } from './QuantityPicker';
import styles from './Order.module.css';

export function DishPage() {
  const { itemId } = useParams();
  const { base } = useCustomer();
  const menu = useMenu();
  const item = menu.data?.items.find((dish) => dish.id === itemId);

  return (
    <ScreenLayout title={item?.name ?? 'Dish'} width="narrow">
      <ButtonLink to={base} variant="secondary" className={styles.back}>
        Back to the menu
      </ButtonLink>
      {menu.isPending && <Spinner label="Loading the dish" />}
      {menu.isError && !menu.data && (
        <Problem error={menu.error} onRetry={() => void menu.refetch()} />
      )}
      {menu.data && !item && <EmptyState title="This dish is not on the menu" />}
      {item && <DishForm key={item.id} item={item} />}
    </ScreenLayout>
  );
}

function DishForm({ item }: { item: MenuItem }) {
  const { session, cart, base } = useCustomer();
  const { currency, acceptingOrders } = session.restaurant;
  const { maxQuantity, maxNoteLength } = session.limits;
  const navigate = useNavigate();
  const [choices, setChoices] = useState<Choices>({});
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  // Missing choices are pointed out only after the customer has tried to add the dish.
  const [tried, setTried] = useState(false);
  // Stops a double tap adding the dish twice before the menu has appeared.
  const added = useRef(false);
  const missing = problems(item, choices);
  const diet = dietLabels[item.diet];

  const add = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (Object.keys(missing).length > 0 || added.current) return;
    added.current = true;
    cart.add(
      { menuItemId: item.id, quantity, optionIds: chosenIds(item, choices), note: note.trim() },
      maxQuantity,
    );
    void navigate(base);
  };

  return (
    <form className={styles.stack} onSubmit={add} noValidate>
      {item.imageUrl && <img className={styles.photo} src={item.imageUrl} alt="" />}
      <p className={styles.muted}>
        <span aria-hidden="true">{diet.mark}</span> {diet.label}
        {item.dietaryTags.length > 0 && ` · ${item.dietaryTags.join(' · ')}`}
      </p>
      {item.description && <p>{item.description}</p>}
      <p className={styles.price}>{formatMoney(item.price, currency)}</p>

      {item.optionGroups.map((group) => {
        const single = group.minSelect === 1 && group.maxSelect === 1;
        const full = (choices[group.id]?.length ?? 0) >= group.maxSelect;
        const error = tried ? missing[group.id] : undefined;
        return (
          <fieldset
            key={group.id}
            className={styles.group}
            aria-describedby={error ? `error-${group.id}` : undefined}
          >
            <legend>
              {group.name}{' '}
              <span className={styles.muted}>
                {single
                  ? '(choose one)'
                  : group.minSelect > 0
                    ? `(choose ${group.minSelect} to ${group.maxSelect})`
                    : `(optional, up to ${group.maxSelect})`}
              </span>
            </legend>
            {group.options.map((option) => {
              const chosen = isChosen(choices, group.id, option.id);
              return (
                <label key={option.id} className={styles.option}>
                  <input
                    type={single ? 'radio' : 'checkbox'}
                    name={group.id}
                    checked={chosen}
                    // A choice that sells out while ticked can still be unticked.
                    disabled={!chosen && (!option.available || (!single && full))}
                    onChange={() => setChoices((old) => toggle(old, group, option.id))}
                  />
                  <span className={styles.grow}>{option.name}</span>
                  {!option.available && <span className={styles.muted}>Sold out</span>}
                  {option.priceDelta !== 0 && (
                    <span>
                      {option.priceDelta > 0 ? '+' : '−'}
                      {formatMoney(Math.abs(option.priceDelta), currency)}
                    </span>
                  )}
                </label>
              );
            })}
            {error && (
              <p id={`error-${group.id}`} className={styles.error} role="alert">
                <span aria-hidden="true">⚠ </span>
                {error}
              </p>
            )}
          </fieldset>
        );
      })}

      {maxNoteLength > 0 && (
        <TextField
          label="Note for the kitchen (optional)"
          value={note}
          maxLength={maxNoteLength}
          onChange={(event) => setNote(event.target.value)}
        />
      )}

      <QuantityPicker label={item.name} value={quantity} max={maxQuantity} onChange={setQuantity} />

      {!item.available && <p role="status">This dish is sold out today.</p>}
      {!acceptingOrders && <p role="status">The restaurant is not taking orders right now.</p>}
      <Button type="submit" size="lg" disabled={!item.available || !acceptingOrders}>
        Add to cart
      </Button>
    </form>
  );
}
