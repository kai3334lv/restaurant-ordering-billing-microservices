import { describe, expect, it } from 'vitest';
import { readConfig } from './env';

describe('readConfig', () => {
  it.each([undefined, '', '   '])('treats %j as no backend', (value) => {
    expect(readConfig({ VITE_API_BASE_URL: value })).toEqual({ apiBaseUrl: null });
  });

  it.each([
    ['https://api.example.com/', 'https://api.example.com'],
    ['http://localhost:8080', 'http://localhost:8080'],
    ['/api/', '/api'],
  ])('accepts %s', (input, expected) => {
    expect(readConfig({ VITE_API_BASE_URL: input }).apiBaseUrl).toBe(expected);
  });

  it.each(['api.example.com', '//evil.example.com', 'ftp://example.com'])('rejects %s', (input) => {
    expect(() => readConfig({ VITE_API_BASE_URL: input })).toThrow(/VITE_API_BASE_URL/);
  });
});
