// Switches the mock backend on. Used only by `npm run dev:mock`.

import { overrideTransport } from '../lib/api';
import { setGoogleButton } from '../lib/auth/google';
import { announce, openMockEvents } from './mockEvents';
import { MOCK_BASE_URL, mockFetch } from './mockFetch';
import { STORAGE_KEY } from './mockStore';
import { PretendGoogle } from './PretendGoogle';

export { SampleDataBanner } from './SampleDataBanner';

export function enableMockBackend(): void {
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch, openEvents: openMockEvents });
  setGoogleButton(PretendGoogle);
  // Another tab of this browser, such as the owner dashboard, changed something.
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) announce({ type: 'menu.updated' });
  });
}
