// The form for adding a dish or changing one.

import { useState, type FormEvent } from 'react';
import { Button, TextField } from '../../design-system';
import { addCategory, addDish, changeDish } from '../../lib/api/owner';
import type { OwnerDish, OwnerMenu } from '../../lib/api/schemas';
import { toPaise } from '../../shared/money';
import { useOwnerAction } from './common';
import styles from './Owner.module.css';

const NEW_CATEGORY = 'new';

interface DishFormProps {
  /** Missing when a dish is being added. */
  dish?: OwnerDish;
  categories: OwnerMenu['categories'];
  onDone: () => void;
}

export function DishForm({ dish, categories, onDone }: DishFormProps) {
  const action = useOwnerAction();
  const [name, setName] = useState(dish?.name ?? '');
  const [price, setPrice] = useState(dish ? String(dish.price / 100) : '');
  // A restaurant that is just starting has no category yet, so the first one is named here.
  const [categoryId, setCategoryId] = useState(
    dish?.categoryId ?? categories[0]?.id ?? NEW_CATEGORY,
  );
  const [newCategory, setNewCategory] = useState('');
  const [diet, setDiet] = useState(dish?.diet ?? 'VEG');
  const [description, setDescription] = useState(dish?.description ?? '');
  const [tried, setTried] = useState(false);

  const paise = toPaise(price);
  const errors = {
    name: name.trim() ? undefined : 'Type the name of the dish.',
    price: paise > 0 ? undefined : 'Type a price in rupees, such as 220.',
    category:
      categoryId !== NEW_CATEGORY || newCategory.trim() ? undefined : 'Name the new category.',
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (errors.name || errors.price || errors.category) return;
    action.mutate(
      async () => {
        let category = categoryId;
        if (category === NEW_CATEGORY) {
          category = (await addCategory(newCategory.trim())).id;
          // Kept, so that trying again after a problem does not add the category twice.
          setCategoryId(category);
        }
        const input = {
          name: name.trim(),
          categoryId: category,
          price: paise,
          diet,
          description: description.trim() || null,
        };
        await (dish ? changeDish(dish.id, input) : addDish(input));
      },
      { onSuccess: onDone },
    );
  };

  return (
    <form className={styles.form} onSubmit={save} noValidate>
      <h2 className={styles.heading}>{dish ? `Edit ${dish.name}` : 'Add a dish'}</h2>
      <TextField
        label="Name"
        value={name}
        maxLength={60}
        onChange={(event) => setName(event.target.value)}
        error={tried ? errors.name : undefined}
      />
      <TextField
        label="Price in rupees"
        value={price}
        inputMode="decimal"
        onChange={(event) => setPrice(event.target.value)}
        error={tried ? errors.price : undefined}
      />
      <label className={styles.field}>
        Category
        <select
          className={styles.control}
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
        >
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
          <option value={NEW_CATEGORY}>New category…</option>
        </select>
      </label>
      {categoryId === NEW_CATEGORY && (
        <TextField
          label="New category name"
          value={newCategory}
          maxLength={40}
          onChange={(event) => setNewCategory(event.target.value)}
          error={tried ? errors.category : undefined}
        />
      )}
      <fieldset className={styles.choices}>
        <legend className="visually-hidden">Veg or non-veg</legend>
        {(['VEG', 'NON_VEG'] as const).map((value) => (
          <label key={value}>
            <input
              type="radio"
              // Sharing a name lets the arrow keys move between the two.
              name="diet"
              checked={diet === value}
              onChange={() => setDiet(value)}
            />
            {value === 'VEG' ? 'Veg' : 'Non-veg'}
          </label>
        ))}
      </fieldset>
      <label className={styles.field}>
        Description (optional)
        <textarea
          className={styles.control}
          value={description}
          maxLength={200}
          rows={2}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>
      <Button type="submit" size="lg" loading={action.isPending}>
        Save dish
      </Button>
      <Button variant="secondary" onClick={onDone}>
        Back without saving
      </Button>
    </form>
  );
}
