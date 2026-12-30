// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(process.cwd(), 'src/design-system/styles/tokens.css'), 'utf8');

function declarations(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf('}', start));
  return Object.fromEntries(
    [...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((match) => [match[1], match[2]]),
  );
}

const light = declarations(':root');
const tv = { ...light, ...declarations("[data-theme='tv']") };

function colour(theme: Record<string, string>, name: string): string {
  const value = theme[name];
  if (!value) throw new Error(`Missing token ${name}`);
  const reference = /^var\((--[\w-]+)\)$/.exec(value);
  return reference?.[1] ? colour(theme, reference[1]) : value;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const channel = parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}

const textPairs = [
  ['--color-text', '--color-background'],
  ['--color-text-muted', '--color-background'],
  ['--color-on-action', '--color-action'],
  ['--color-on-accent', '--color-accent'],
  ['--color-on-danger', '--color-danger'],
  ['--color-danger', '--color-background'],
] as const;

describe.each([
  ['light', light],
  ['tv', tv],
])('%s theme contrast (WCAG AA)', (_name, theme) => {
  it.each(textPairs)('%s on %s is at least 4.5:1', (foreground, background) => {
    expect(contrast(colour(theme, foreground), colour(theme, background))).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it.each(['--color-focus', '--color-border-strong'])('%s is at least 3:1', (token) => {
    expect(
      contrast(colour(theme, token), colour(theme, '--color-background')),
    ).toBeGreaterThanOrEqual(3);
  });
});
