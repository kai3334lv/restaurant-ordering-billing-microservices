import { describe, expect, it } from 'vitest';
import { sampleMenu } from '../../mocks/sampleData';
import { defaultQuery, isBrowsing, menuSections, type MenuQuery } from './menuView';

const names = (query: Partial<MenuQuery>) =>
  menuSections(sampleMenu, { ...defaultQuery, ...query }).flatMap((section) =>
    section.items.map((item) => item.name),
  );

describe('menuSections', () => {
  it('keeps the restaurant category order', () => {
    expect(menuSections(sampleMenu, defaultQuery).map((section) => section.name)).toEqual([
      'Starters',
      'Main course',
      'Biryani',
      'Desserts',
      'Beverages',
    ]);
  });

  it('searches names and descriptions, needing every word', () => {
    expect(names({ diet: 'NON_VEG', search: '  CHICKEN biryani ' })).toEqual(['Chicken Biryani']);
    expect(names({ search: 'lentils' })).toEqual(['Dal Makhani']);
  });

  it('shows veg dishes until the switch is moved to non-veg', () => {
    expect(names({ categoryId: 'biryani' })).toEqual(['Vegetable Biryani', 'Paneer Biryani']);
    expect(names({ diet: 'NON_VEG', categoryId: 'biryani' })).toEqual(['Chicken Biryani']);
  });

  it('sorts within each category without changing the source menu', () => {
    const before = sampleMenu.items.map((item) => item.id);
    expect(names({ categoryId: 'desserts', sort: 'price-high' })).toEqual([
      'Pistachio Kulfi',
      'Gulab Jamun',
    ]);
    expect(sampleMenu.items.map((item) => item.id)).toEqual(before);
  });

  it('returns nothing when no dish matches', () => {
    expect(menuSections(sampleMenu, { ...defaultQuery, search: 'sushi' })).toEqual([]);
  });

  it('counts sorting as still browsing, but not searching or filtering', () => {
    expect(isBrowsing({ ...defaultQuery, sort: 'name' })).toBe(true);
    expect(isBrowsing({ ...defaultQuery, search: 'dal' })).toBe(false);
    expect(isBrowsing({ ...defaultQuery, categoryId: 'mains' })).toBe(false);
    expect(isBrowsing({ ...defaultQuery, diet: 'NON_VEG' })).toBe(true);
  });
});
