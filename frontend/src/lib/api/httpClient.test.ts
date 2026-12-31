import { describe, expect, it, vi } from 'vitest';
import { ApiError, userMessage } from './errors';
import { createHttpClient } from './httpClient';

// These tests replace fetch to exercise the transport. The paths are not real endpoints.
const baseUrl = 'https://gateway.test';

const respond = (body: string | null, status = 200) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(body, { status }));

const failure = async (promise: Promise<unknown>) => {
  const error = await promise.then(
    () => {
      throw new Error('expected the request to fail');
    },
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
};

describe('createHttpClient', () => {
  it('fails clearly, without any network call, when no backend is configured', async () => {
    const fetchFn = respond('{}');
    const request = createHttpClient({ baseUrl: null, fetchFn });

    expect((await failure(request('/anything'))).kind).toBe('not-configured');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('sends JSON to the configured address and returns the parsed body', async () => {
    const fetchFn = respond('{"ok":true}');
    const request = createHttpClient({ baseUrl, fetchFn });

    await expect(request('/thing', { method: 'POST', body: { a: 1 } })).resolves.toEqual({
      ok: true,
    });
    expect(fetchFn).toHaveBeenCalledWith(
      `${baseUrl}/thing`,
      expect.objectContaining({
        method: 'POST',
        body: '{"a":1}',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      }),
    );
  });

  it('accepts an empty success response', async () => {
    const request = createHttpClient({ baseUrl, fetchFn: respond(null, 204) });
    await expect(request('/thing')).resolves.toBeUndefined();
  });

  it('reports HTTP errors without exposing the server message to people', async () => {
    const request = createHttpClient({
      baseUrl,
      fetchFn: respond('{"detail":"SQL error at line 3"}', 500),
    });

    const error = await failure(request('/thing'));

    expect(error).toMatchObject({ kind: 'http', status: 500 });
    expect(userMessage(error)).not.toContain('SQL');
  });

  it('marks an empty POST as JSON too, so the backend can refuse everything else', async () => {
    const fetchFn = respond('');
    const request = createHttpClient({ baseUrl, fetchFn });

    await request('/thing', { method: 'POST' });
    expect(fetchFn).toHaveBeenCalledWith(
      `${baseUrl}/thing`,
      expect.objectContaining({
        body: '{}',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      }),
    );
  });

  it('keeps the status when the error body is not JSON', async () => {
    const request = createHttpClient({ baseUrl, fetchFn: respond('<html>Bad gateway', 502) });
    expect(await failure(request('/thing'))).toMatchObject({ kind: 'http', status: 502 });
  });

  it('rejects a success response that is not JSON', async () => {
    const request = createHttpClient({ baseUrl, fetchFn: respond('<html>') });
    expect((await failure(request('/thing'))).kind).toBe('invalid-response');
  });

  it('reports network failures', async () => {
    const fetchFn = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'));
    const request = createHttpClient({ baseUrl, fetchFn });
    expect((await failure(request('/thing'))).kind).toBe('network');
  });

  const neverReplies = vi.fn<typeof fetch>(
    (_url, init) =>
      new Promise((_resolve, reject) => {
        const rejectAborted = () => reject(new DOMException('Aborted', 'AbortError'));
        if (init?.signal?.aborted) rejectAborted();
        init?.signal?.addEventListener('abort', rejectAborted);
      }),
  );

  it('times out', async () => {
    const request = createHttpClient({ baseUrl, fetchFn: neverReplies, timeoutMs: 5 });
    expect((await failure(request('/thing'))).kind).toBe('timeout');
  });

  it('distinguishes a cancelled request from a timeout', async () => {
    const request = createHttpClient({ baseUrl, fetchFn: neverReplies });
    const controller = new AbortController();
    const pending = request('/thing', { signal: controller.signal });
    controller.abort();
    expect((await failure(pending)).kind).toBe('aborted');
  });
});
