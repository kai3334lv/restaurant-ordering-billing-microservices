import { afterEach, describe, expect, it, vi } from 'vitest';
import { MOCK_BASE_URL, mockFetch } from '../../mocks/mockFetch';
import { getMenu, startTableSession } from './customer';
import { ApiError, errorCode, userMessage } from './errors';
import { overrideTransport } from './index';

const use = (fetchFn: typeof fetch) => overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn });

const reply = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));

afterEach(() => overrideTransport(null));

describe('customer API', () => {
  it('starts a session with the token in the body, not the address', async () => {
    const fetchFn = vi.fn(mockFetch);
    use(fetchFn);

    const session = await startTableSession('demo');

    expect(session.table.label).toBe('T04');
    expect(fetchFn).toHaveBeenCalledWith(
      '/api/v1/public/table-sessions',
      expect.objectContaining({ method: 'POST', body: '{"tableToken":"demo"}' }),
    );
  });

  it('loads a menu that matches the contract, and ignores extra fields', async () => {
    use(reply({ categories: [], items: [], somethingNew: true }));
    await expect(getMenu('s1')).resolves.toEqual({ categories: [], items: [] });
  });

  it('keeps a hostile session ID from changing the path', async () => {
    const fetchFn = reply({ categories: [], items: [] });
    use(fetchFn);

    await getMenu('../../admin');

    expect(fetchFn.mock.calls[0]?.[0]).toBe('/api/v1/public/table-sessions/..%2F..%2Fadmin/menu');
  });

  it('rejects script addresses sent by a backend', async () => {
    use(mockFetch);
    const session = await startTableSession('demo');
    use(
      reply({
        ...session,
        restaurant: { ...session.restaurant, instagramUrl: 'javascript:alert(1)' },
      }),
    );

    await expect(startTableSession('demo')).rejects.toMatchObject({ kind: 'invalid-response' });
  });

  it('tells a guest with an expired session to scan again, not to sign in', () => {
    const error = new ApiError('http', {
      status: 401,
      body: { error: { code: 'SESSION_EXPIRED' } },
    });

    expect(errorCode(error)).toBe('SESSION_EXPIRED');
    expect(userMessage(error)).toBe('Please scan the table QR code again.');
  });
});
