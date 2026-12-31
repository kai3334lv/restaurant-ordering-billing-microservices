// The sound a customer hears when their order has gone through: three soft rising bell notes.

import { playNotes, type Note } from '../../shared/sound';

/** A bell is a note with a fainter, shorter one an octave above. */
const bell = (frequency: number, at: number): Note[] => [
  { frequency, at, length: 0.9, volume: 0.25 },
  { frequency: frequency * 2, at, length: 0.35, volume: 0.06 },
];

/** G, C and E. */
export const playOrderChime = () =>
  playNotes([...bell(783.99, 0), ...bell(1046.5, 0.1), ...bell(1318.51, 0.2)]);
