// Made-up sample data, not a real restaurant.
import type { Menu, MenuItem, TableSession } from '../lib/api/schemas';

/** A simple drawn logo, so that the restaurant header can be seen with one. */
function picture(background: string, foreground: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${background}"/><circle cx="40" cy="40" r="24" fill="${foreground}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

export const sampleRestaurant: TableSession['restaurant'] = {
  name: 'Sample Kitchen',
  logoUrl: picture('#181b17', '#d07e42'),
  coverImageUrl: null,
  description: 'An invented restaurant for trying out the screens.',
  address: '12 Example Road, Sampletown',
  openingHours: 'Every day, 11:00 to 23:00',
  currency: 'INR',
  acceptingOrders: true,
  // example.com is reserved for examples: these lead to no real account.
  instagramUrl: 'https://example.com/sample-instagram',
  googleReviewUrl: 'https://example.com/sample-review',
};

const portion: MenuItem['optionGroups'][number] = {
  id: 'portion',
  name: 'Portion',
  minSelect: 1,
  maxSelect: 1,
  options: [
    { id: 'regular', name: 'Regular', priceDelta: 0, available: true },
    { id: 'large', name: 'Large', priceDelta: 8000, available: true },
  ],
};

const spice: MenuItem['optionGroups'][number] = {
  id: 'spice',
  name: 'Spice level',
  minSelect: 1,
  maxSelect: 1,
  options: [
    { id: 'mild', name: 'Mild', priceDelta: 0, available: true },
    { id: 'medium', name: 'Medium', priceDelta: 0, available: true },
    { id: 'hot', name: 'Hot', priceDelta: 0, available: true },
  ],
};

// An optional group, so that "up to 2" and a sold-out choice can be tried.
const addOns: MenuItem['optionGroups'][number] = {
  id: 'add-ons',
  name: 'Add-ons',
  minSelect: 0,
  maxSelect: 2,
  options: [
    { id: 'raita', name: 'Extra raita', priceDelta: 4000, available: true },
    { id: 'onions', name: 'Fried onions', priceDelta: 2000, available: true },
    { id: 'papad', name: 'Papad', priceDelta: 3000, available: true },
    { id: 'gravy', name: 'Extra gravy', priceDelta: 5000, available: false },
  ],
};

type Dish = Pick<MenuItem, 'id' | 'categoryId' | 'name' | 'price' | 'diet' | 'description'> &
  Partial<MenuItem>;

const dish = (values: Dish): MenuItem => ({
  dietaryTags: [],
  available: true,
  featured: false,
  popular: false,
  optionGroups: [],
  ...values,
});

export const sampleMenu: Menu = {
  categories: [
    { id: 'starters', name: 'Starters' },
    { id: 'mains', name: 'Main course' },
    { id: 'biryani', name: 'Biryani' },
    { id: 'desserts', name: 'Desserts' },
    { id: 'drinks', name: 'Beverages' },
  ],
  items: [
    dish({
      id: 'paneer-tikka',
      categoryId: 'starters',
      name: 'Paneer Tikka',
      description: 'Char-grilled cottage cheese with peppers and onion.',
      price: 22000,
      diet: 'VEG',
      featured: true,
      optionGroups: [spice],
    }),
    dish({
      id: 'chilli-chicken',
      categoryId: 'starters',
      name: 'Chilli Chicken',
      description: 'Crisp chicken tossed with green chilli and garlic.',
      price: 26000,
      diet: 'NON_VEG',
      popular: true,
      optionGroups: [spice],
    }),
    dish({
      id: 'spring-rolls',
      categoryId: 'starters',
      name: 'Veg Spring Rolls',
      description: 'Crisp rolls filled with vegetables.',
      price: 18000,
      diet: 'VEG',
    }),
    dish({
      id: 'dal-makhani',
      categoryId: 'mains',
      name: 'Dal Makhani',
      description: 'Black lentils simmered slowly with butter.',
      price: 21000,
      diet: 'VEG',
      dietaryTags: ['Contains dairy'],
      popular: true,
    }),
    dish({
      id: 'butter-chicken',
      categoryId: 'mains',
      name: 'Butter Chicken',
      description: 'Tomato and butter gravy with tandoori chicken.',
      price: 32000,
      diet: 'NON_VEG',
      dietaryTags: ['Contains dairy', 'Contains nuts'],
      featured: true,
      optionGroups: [portion],
    }),
    dish({
      id: 'palak-paneer',
      categoryId: 'mains',
      name: 'Palak Paneer',
      description: 'Cottage cheese in spinach gravy.',
      price: 25000,
      diet: 'VEG',
      dietaryTags: ['Contains dairy'],
    }),
    dish({
      id: 'veg-biryani',
      categoryId: 'biryani',
      name: 'Vegetable Biryani',
      description: 'Fragrant rice layered with seasonal vegetables.',
      price: 24000,
      diet: 'VEG',
      optionGroups: [portion, spice, addOns],
    }),
    dish({
      id: 'chicken-biryani',
      categoryId: 'biryani',
      name: 'Chicken Biryani',
      description: 'Slow-cooked rice and chicken, served with raita.',
      price: 29000,
      diet: 'NON_VEG',
      popular: true,
      optionGroups: [portion, spice, addOns],
    }),
    dish({
      id: 'paneer-biryani',
      categoryId: 'biryani',
      name: 'Paneer Biryani',
      description: 'Saffron rice with paneer and vegetables.',
      price: 27000,
      diet: 'VEG',
      dietaryTags: ['Contains dairy'],
    }),
    dish({
      id: 'gulab-jamun',
      categoryId: 'desserts',
      name: 'Gulab Jamun',
      description: 'Two warm milk dumplings in syrup.',
      price: 11000,
      diet: 'VEG',
    }),
    dish({
      id: 'kulfi',
      categoryId: 'desserts',
      name: 'Pistachio Kulfi',
      description: null,
      price: 13000,
      diet: 'VEG',
      dietaryTags: ['Contains nuts'],
      available: false,
    }),
    dish({
      id: 'lime-soda',
      categoryId: 'drinks',
      name: 'Fresh Lime Soda',
      description: 'Sweet, salted or both.',
      price: 9000,
      diet: 'VEG',
    }),
    dish({
      id: 'lassi',
      categoryId: 'drinks',
      name: 'Sweet Lassi',
      description: 'Chilled sweet yoghurt drink.',
      price: 12000,
      diet: 'VEG',
      dietaryTags: ['Contains dairy'],
    }),
  ],
};
