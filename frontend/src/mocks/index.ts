// Switches the mock backend on. Used only by `npm run dev:mock`.

import { overrideTransport } from '../lib/api';
import { openMockEvents } from './mockEvents';
import { MOCK_BASE_URL, mockFetch } from './mockFetch';

export { SampleDataBanner } from './SampleDataBanner';

export function enableMockBackend(): void {
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch, openEvents: openMockEvents });
}
