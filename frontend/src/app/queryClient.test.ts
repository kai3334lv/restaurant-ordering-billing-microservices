import { describe, expect, it } from 'vitest';
import { ApiError } from '../lib/api';
import { createQueryClient, shouldRetry } from './queryClient';

describe('request retries', () => {
  it('retries temporary failures a limited number of times', () => {
    expect(shouldRetry(0, new ApiError('network'))).toBe(true);
    expect(shouldRetry(1, new ApiError('http', { status: 503 }))).toBe(true);
    expect(shouldRetry(2, new ApiError('network'))).toBe(false);
  });

  it('does not retry failures that will not fix themselves', () => {
    expect(shouldRetry(0, new ApiError('not-configured'))).toBe(false);
    expect(shouldRetry(0, new ApiError('http', { status: 404 }))).toBe(false);
  });

  it('never retries actions', () => {
    expect(createQueryClient().getDefaultOptions().mutations?.retry).toBe(false);
  });
});
