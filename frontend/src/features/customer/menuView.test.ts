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
    expect(names({ search: '  CHICKEN biryani ' })).toEqual(['Chicken Biryani']);
    expect(names({ search: 'lentils' })).toEqual(['Dal Makhani']);
  });

  it('filters by diet and category together', () => {
    expect(names({ diet: 'VEG', categoryId: 'biryani' })).toEqual(['Vegetable Biryani']);
  });

  it('sorts within each category without changing the source menu', () => {
    const before = sampleMenu.items.map((item) => item.id);
    expect(names({ categoryId: 'mains', sort: 'price-high' })).toEqual([
      'Butter Chicken',
      'Dal Makhani',
    ]);
    expect(sampleMenu.items.map((item) => item.id)).toEqual(before);
  });

  it('returns nothing when no dish matches', () => {
    expect(menuSections(sampleMenu, { ...defaultQuery, search: 'sushi' })).toEqual([]);
  });

  it('counts sorting as still browsing, but not searching or filtering', () => {
    expect(isBrowsing({ ...defaultQuery, sort: 'name' })).toBe(true);
    expect(isBrowsing({ ...defaultQuery, search: 'dal' })).toBe(false);
    expect(isBrowsing({ ...defaultQuery, diet: 'VEG' })).toBe(false);
  });
});
