// The pretend menu: the sample dishes plus whatever the owner and the test buttons changed.
import { dishInputSchema, type MenuItem, type OwnerDish, type OwnerMenu } from '../lib/api/schemas';
import { randomId } from '../shared/randomId';
import { announce } from './mockEvents';
import { Refusal } from './mockRefusal';
import { changeState, readState, type MockState } from './mockStore';
import { sampleMenu } from './sampleData';

/** The date on this device, so that "off for today" ends at midnight. */
function today(): string {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

function allDishes(state: MockState): OwnerDish[] {
  return [...sampleMenu.items, ...state.addedDishes]
    .filter((dish) => !state.deletedDishes.includes(dish.id))
    .map((dish) => {
      const item = { ...dish, ...state.editedDishes[dish.id] };
      return {
        ...item,
        price: item.price + state.priceRise,
        available: item.available && !state.soldOut.includes(item.id),
        onToday: state.offDays[item.id] !== today(),
      };
    });
}

const categories = (state: MockState) => [...sampleMenu.categories, ...state.addedCategories];

/** What customers see: dishes taken off for today are not there at all. */
export function currentMenu(): { categories: OwnerMenu['categories']; items: MenuItem[] } {
  const state = readState();
  return {
    categories: categories(state),
    items: allDishes(state).filter((dish) => dish.onToday),
  };
}

export function ownerMenu(): OwnerMenu {
  const state = readState();
  return { categories: categories(state), items: allDishes(state) };
}

function find(dishId: string): OwnerDish {
  const dish = allDishes(readState()).find((candidate) => candidate.id === dishId);
  if (!dish) throw new Refusal(404, 'NOT_FOUND');
  return dish;
}

function readInput(body: unknown) {
  const parsed = dishInputSchema.safeParse(body);
  const known = categories(readState()).some((c) => c.id === parsed.data?.categoryId);
  if (!parsed.success || !known) throw new Refusal(400, 'VALIDATION_FAILED');
  return parsed.data;
}

/** Saves a change and tells open phones that the menu is different. */
function save(change: (state: MockState) => void) {
  try {
    changeState(change);
  } catch {
    // Browser storage is full, which big photos can do.
    throw new Refusal(507, 'STORAGE_FULL');
  }
  announce({ type: 'menu.updated' });
}

export function createCategory(value: unknown) {
  const name = typeof value === 'string' ? value.trim() : '';
  const taken = categories(readState()).some((c) => c.name.toLowerCase() === name.toLowerCase());
  if (!name || name.length > 40 || taken) throw new Refusal(400, 'VALIDATION_FAILED');
  const category = { id: `category-${randomId()}`, name };
  save((state) => void state.addedCategories.push(category));
  return category;
}

export function createDish(body: unknown): OwnerDish {
  const input = readInput(body);
  const id = `dish-${randomId()}`;
  save((state) => {
    state.addedDishes.push({
      ...input,
      id,
      dietaryTags: [],
      available: true,
      featured: false,
      popular: false,
      optionGroups: [],
    });
  });
  return find(id);
}

export function updateDish(dishId: string, body: unknown): OwnerDish {
  find(dishId);
  const input = readInput(body);
  save((state) => {
    // The price typed in is the price charged, so the test price rise is taken back off.
    state.editedDishes[dishId] = { ...input, price: input.price - state.priceRise };
  });
  return find(dishId);
}

export function setDishOnToday(dishId: string, onToday: unknown): OwnerDish {
  find(dishId);
  if (typeof onToday !== 'boolean') throw new Refusal(400, 'VALIDATION_FAILED');
  save((state) => {
    if (onToday) delete state.offDays[dishId];
    else state.offDays[dishId] = today();
  });
  return find(dishId);
}

export function removeDish(dishId: string): void {
  find(dishId);
  save((state) => void state.deletedDishes.push(dishId));
}
