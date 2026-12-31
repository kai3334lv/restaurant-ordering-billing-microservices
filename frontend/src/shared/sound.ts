// Sounds are made in the browser, so there are no sound files to download or to license.

let audio: AudioContext | undefined;

/** Browsers only allow sound after a tap, so this has to be called from one. */
export function unlockSound(): void {
  if (typeof AudioContext === 'undefined') return;
  audio ??= new AudioContext();
  void audio.resume();
}

/** Whether a tap has let this page make sound yet. A reload forgets it. */
export const soundUnlocked = () => audio !== undefined;

export interface Note {
  frequency: number;
  /** Seconds from now. */
  at: number;
  length: number;
  volume: number;
}

/** Each note starts quickly and dies away, like something struck. */
export function playNotes(notes: Note[]): void {
  if (!audio) return;
  for (const { frequency, at, length, volume } of notes) {
    const start = audio.currentTime + at;
    const tone = audio.createOscillator();
    const loudness = audio.createGain();
    tone.frequency.value = frequency;
    loudness.gain.setValueAtTime(0.001, start);
    loudness.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    loudness.gain.exponentialRampToValueAtTime(0.001, start + length);
    tone.connect(loudness).connect(audio.destination);
    tone.start(start);
    tone.stop(start + length);
  }
}
