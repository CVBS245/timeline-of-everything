import type { Category } from './types';

// Colours are picked to stay distinguishable from each other and readable on the dark background.
export const CATEGORIES: Category[] = [
  { id: 'pinned', name: 'Your search results', color: '#ffd666', description: 'Things you found with the search bar. Clear them from the search box.', maxRows: 3, defaultOn: true },
  { id: 'evolution', name: 'Prehistory & human evolution', color: '#c9a26b', description: 'Human ancestors, migrations, early tools and farming.', maxRows: 4, defaultOn: true },
  { id: 'empires', name: 'Empires & states', color: '#e0645c', description: 'Empires, dynasties, kingdoms and countries.', maxRows: 6, defaultOn: true },
  { id: 'leaders', name: 'Political leaders', color: '#f0a04b', description: 'Rulers and statesmen, shown as lifespans.', maxRows: 5, defaultOn: true },
  { id: 'religion', name: 'Religion & philosophy', color: '#b07fe0', description: 'Founders, thinkers and religious movements.', maxRows: 4, defaultOn: true },
  { id: 'science', name: 'Science & technology', color: '#4fb3e8', description: 'Discoveries, inventions and scientists.', maxRows: 5, defaultOn: true },
  { id: 'exploration', name: 'Exploration & space', color: '#45c4a0', description: 'Voyages, discoveries and spaceflight.', maxRows: 3, defaultOn: true },
  { id: 'wars', name: 'Wars & conflicts', color: '#d9534f', description: 'Wars, revolutions and key battles.', maxRows: 4, defaultOn: true },
  { id: 'arts', name: 'Arts & culture', color: '#e87fb3', description: 'Literature, art, music and artists.', maxRows: 4, defaultOn: true },
  { id: 'sports', name: 'Sports', color: '#8bc34a', description: 'Sporting events, competitions and athletes.', maxRows: 3, defaultOn: true },
  { id: 'disasters', name: 'Disasters & pandemics', color: '#9e9e9e', description: 'Plagues, eruptions and natural disasters.', maxRows: 3, defaultOn: true },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  Category['id'],
  Category
>;
