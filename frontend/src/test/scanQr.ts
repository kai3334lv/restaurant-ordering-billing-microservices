// Reads a QR code that is on the screen, the way a phone camera would.

import jsQR from 'jsqr';

/** Takes the drawing's `viewBox` and `path`, and returns the address inside. */
export function scanQr(viewBox: string, path: string): string | undefined {
  const size = Number(viewBox.split(' ')[2]);
  const scale = 4;
  const width = size * scale;
  const pixels = new Uint8ClampedArray(width * width * 4).fill(255);

  for (const [, x, y] of path.matchAll(/M(\d+) (\d+)/g)) {
    for (let down = 0; down < scale; down += 1) {
      const start = ((Number(y) * scale + down) * width + Number(x) * scale) * 4;
      for (let across = 0; across < scale; across += 1) {
        pixels.fill(0, start + across * 4, start + across * 4 + 3);
      }
    }
  }
  return jsQR(pixels, width, width)?.data;
}
