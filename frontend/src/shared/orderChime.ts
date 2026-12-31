// The sound of an order: three soft rising bell notes. A customer hears them once when their order
// has gone through, the owner twice when one is waiting to be confirmed.

import { playNotes, type Note } from './sound';

/** Seconds from the start of one chime to the start of the next. */
const REPEAT_AFTER = 1.2;

/** A bell is a note with a fainter, shorter one an octave above. */
const bell = (frequency: number, at: number): Note[] => [
  { frequency, at, length: 0.9, volume: 0.25 },
  { frequency: frequency * 2, at, length: 0.35, volume: 0.06 },
];

/** G, C and E. */
const chime = (start: number): Note[] => [
  ...bell(783.99, start),
  ...bell(1046.5, start + 0.1),
  ...bell(1318.51, start + 0.2),
];

export const playOrderChime = (times = 1) =>
  playNotes(Array.from({ length: times }, (_, turn) => chime(turn * REPEAT_AFTER)).flat());
