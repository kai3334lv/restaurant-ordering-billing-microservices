// The backend will be built from docs/customer-api-proposal.md, so it has to list every call the
// frontend makes and every error code the sample backend answers with.

import { afterEach, describe, expect, it } from 'vitest';
import proposal from '../../../docs/customer-api-proposal.md?raw';
import * as admin from './admin';
import * as auth from './auth';
import * as customer from './customer';
import * as display from './display';
import { overrideTransport } from './index';
import * as kitchen from './kitchen';
import * as owner from './owner';
import * as staffAuth from './staffAuth';

/** `{orderId}` and the like, and whatever the test passes in, all read as `{}`. */
const shape = (path: string) => path.replaceAll(/\{[^}]*\}|SOMETHING/g, '{}').split('?')[0]!;

/** Every `METHOD /path` in the document's tables. A row can name two methods for one path. */
function listed() {
  const calls = new Set<string>();
  for (const row of proposal.split('\n')) {
    if (!row.startsWith('| `')) continue;
    const cell = row.split('|')[1]!;
    const path = /(?:\/|\{s\})[^ `]*/.exec(cell)?.[0];
    if (!path) continue;
    const full = path.replace('{s}', '/public/table-sessions/{}');
    for (const [method] of cell.matchAll(/GET|POST|PUT|PATCH|DELETE/g)) {
      calls.add(`${method} ${shape(full)}`);
    }
  }
  return calls;
}

/** Runs every function of the API modules and notes what each one asks the server for. */
async function made() {
  const calls = new Set<string>();
  overrideTransport({
    baseUrl: '/api',
    fetchFn: async (input, init) => {
      const address = input instanceof Request ? input.url : input.toString();
      calls.add(`${init?.method ?? 'GET'} ${shape(address.replace('/api/v1', ''))}`);
      return new Response(null, { status: 204 });
    },
  });
  // Stands in for an ID, a key or an abort signal, whichever the function takes there.
  const anything = Object.assign(new AbortController().signal, { toString: () => 'SOMETHING' });
  for (const module of [admin, auth, customer, display, kitchen, owner, staffAuth]) {
    for (const call of Object.values(module)) {
      if (typeof call !== 'function') continue;
      // The empty answer is refused by the functions that expect data. Only the request matters.
      const run = call as (...values: unknown[]) => Promise<unknown>;
      await run(anything, anything, anything).catch(() => {});
    }
  }
  return calls;
}

afterEach(() => overrideTransport(null));

describe('the API proposal', () => {
  it('lists every call the frontend makes', async () => {
    const calls = await made();
    expect(calls.size).toBeGreaterThan(50);
    const documented = listed();
    expect([...calls].filter((call) => !documented.has(call))).toEqual([]);
  });

  it('names every error code the sample backend answers with', () => {
    const sources = import.meta.glob<string>('../../mocks/*.ts', {
      query: '?raw',
      import: 'default',
      eager: true,
    });
    const codes = Object.values(sources).flatMap((source) =>
      [...source.matchAll(/Refusal\(\d+, '([A-Z_]+)'/g)].map((match) => match[1]!),
    );
    expect(codes.length).toBeGreaterThan(20);
    expect([...new Set(codes)].filter((code) => !proposal.includes(`\`${code}\``))).toEqual([]);
  });
});
