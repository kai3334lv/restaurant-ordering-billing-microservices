// Pretend platform administration. Only the sample restaurant has tables, a menu and screens; the
// ones added here are just entries in the list.
import type { RestaurantAccount } from '../lib/api/schemas';
import { randomId } from '../shared/randomId';
import { Refusal } from './mockRefusal';
import { restaurant } from './mockRestaurant';
import { runRoutes, type Body, type Route } from './mockRoutes';
import { changeState, readState, SAMPLE_RESTAURANT_ID } from './mockStore';

function restaurants(): RestaurantAccount[] {
  const { addedRestaurants, restaurantsOff } = readState();
  const sample = {
    id: SAMPLE_RESTAURANT_ID,
    name: restaurant().name,
    ownerEmail: 'owner@example.com',
  };
  return [sample, ...addedRestaurants].map((one) => ({
    ...one,
    active: !restaurantsOff.includes(one.id),
  }));
}

function createRestaurant(body: Body): void {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const ownerEmail = typeof body.ownerEmail === 'string' ? body.ownerEmail.trim() : '';
  if (!name || name.length > 60 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
    throw new Refusal(400, 'VALIDATION_FAILED');
  }
  // One person may own two restaurants, but not two with the same name.
  const same = (one: RestaurantAccount) =>
    one.name.toLowerCase() === name.toLowerCase() &&
    one.ownerEmail.toLowerCase() === ownerEmail.toLowerCase();
  if (restaurants().some(same)) throw new Refusal(409, 'RESTAURANT_EXISTS');
  const added = { id: `restaurant-${randomId()}`, name, ownerEmail };
  changeState((state) => void state.addedRestaurants.push(added));
}

function setActive(id: string, body: Body): void {
  if (!restaurants().some((one) => one.id === id)) throw new Refusal(404, 'NOT_FOUND');
  if (typeof body.active !== 'boolean') throw new Refusal(400, 'VALIDATION_FAILED');
  changeState((state) => {
    state.restaurantsOff = state.restaurantsOff.filter((other) => other !== id);
    if (!body.active) state.restaurantsOff.push(id);
  });
}

const routes: Route[] = [
  ['GET', 'restaurants', () => ({ restaurants: restaurants() })],
  ['POST', 'restaurants', (_, body) => createRestaurant(body)],
  ['PATCH', 'restaurants/:id', (id, body) => setActive(id, body)],
];

export const adminRequest = (method: string, path: string, rawBody: string) =>
  runRoutes(routes, method, path, rawBody);
