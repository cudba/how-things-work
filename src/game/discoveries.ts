// What can be found in the meadow, in the order of the album.
// view: the existing scene it opens. Without one, something has to be solved in the meadow itself.
// For older kids, texts and tasks belong here too, per age
export interface Discovery { name: string; icon: string; view?: string }

export const DISCOVERIES: readonly Discovery[] = [
  { name: 'tree', icon: '🌳', view: 'life' },
  { name: 'cloud', icon: '🌧️', view: 'weather' },
  { name: 'flower', icon: '🌼' },
  { name: 'moon', icon: '🌙', view: 'moon' },
  { name: 'rocket', icon: '🚀', view: 'flight' },
];
