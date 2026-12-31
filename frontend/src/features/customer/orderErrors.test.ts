import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api';
import { orderMessage } from './orderErrors';

describe('a refused order', () => {
  it('says to ask staff when the restaurant has been switched off', () => {
    const body = { error: { code: 'RESTAURANT_UNAVAILABLE' } };
    const message = orderMessage(new ApiError('http', { status: 409, body }));
    expect(message).toContain('Nothing was ordered');
    expect(message).toContain('ask a member of staff');
  });
});
