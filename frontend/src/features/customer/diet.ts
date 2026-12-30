import type { MenuItem } from '../../lib/api/schemas';

/** A shape as well as a word, so that colour is never the only clue. */
export const dietLabels: Record<MenuItem['diet'], { mark: string; label: string }> = {
  VEG: { mark: '●', label: 'Veg' },
  NON_VEG: { mark: '▲', label: 'Non-veg' },
};
