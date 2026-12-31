// Draws a QR code. It is made in the browser, so the address is not sent to any QR website.

import { encode } from 'uqr';

/** White space around the code, in its own squares. Cameras need it. */
const BORDER = 4;

export function QrCode({
  text,
  label,
  className,
}: {
  text: string;
  label: string;
  className?: string;
}) {
  const { data, size } = encode(text, { ecc: 'M', border: BORDER });
  const dark = data
    .flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : '')))
    .join('');

  // Always dark on white, whatever the screen's colours, so that it scans.
  return (
    <svg
      role="img"
      aria-label={label}
      className={className}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={dark} fill="#181b17" />
    </svg>
  );
}
