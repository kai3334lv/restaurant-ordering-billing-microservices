// The form for adding a dish or changing one.

import { useState, type FormEvent } from 'react';
import { Button, TextField, useToast } from '../../design-system';
import { addCategory, addDish, changeDish } from '../../lib/api/owner';
import type { OwnerDish, OwnerMenu } from '../../lib/api/schemas';
import { useOwnerAction } from './common';
import styles from './Owner.module.css';
import { squarePhoto } from './photo';

const NEW_CATEGORY = 'new';

interface DishFormProps {
  /** Missing when a dish is being added. */
  dish?: OwnerDish;
  categories: OwnerMenu['categories'];
  onDone: () => void;
}

export function DishForm({ dish, categories, onDone }: DishFormProps) {
  const action = useOwnerAction();
  const toast = useToast();
  const [name, setName] = useState(dish?.name ?? '');
  const [price, setPrice] = useState(dish ? String(dish.price / 100) : '');
  const [categoryId, setCategoryId] = useState(dish?.categoryId ?? categories[0]?.id ?? '');
  const [newCategory, setNewCategory] = useState('');
  const [diet, setDiet] = useState(dish?.diet ?? 'VEG');
  const [description, setDescription] = useState(dish?.description ?? '');
  const [imageUrl, setImageUrl] = useState(dish?.imageUrl ?? null);
  const [tried, setTried] = useState(false);

  const paise = /^\d{1,6}(\.\d{1,2})?$/.test(price.trim()) ? Math.round(Number(price) * 100) : 0;
  const errors = {
    name: name.trim() ? undefined : 'Type the name of the dish.',
    price: paise > 0 ? undefined : 'Type a price in rupees, such as 220.',
    category:
      categoryId !== NEW_CATEGORY || newCategory.trim() ? undefined : 'Name the new category.',
  };

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      setImageUrl(await squarePhoto(file));
    } catch {
      toast({ message: 'That photo could not be read. Try another.', tone: 'danger' });
    }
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
          imageUrl,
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
            <input type="radio" checked={diet === value} onChange={() => setDiet(value)} />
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
      <label className={styles.field}>
        Photo (optional)
        <input
          className={styles.control}
          type="file"
          accept="image/*"
          onChange={(event) => void choosePhoto(event.target.files?.[0])}
        />
      </label>
      {imageUrl && (
        <div className={styles.head}>
          <img className={styles.preview} src={imageUrl} alt="Chosen for this dish" />
          <Button variant="secondary" onClick={() => setImageUrl(null)}>
            Remove photo
          </Button>
        </div>
      )}
      <Button type="submit" size="lg" loading={action.isPending}>
        Save dish
      </Button>
      <Button variant="secondary" onClick={onDone}>
        Back without saving
      </Button>
    </form>
  );
}
