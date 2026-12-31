// Switches the mock backend on. Used only by `npm run dev:mock`.

import { overrideTransport } from '../lib/api';
import { setGoogleButton } from '../lib/auth/google';
import { setSignInHint } from '../lib/auth/signInHint';
import { announce, openMockEvents } from './mockEvents';
import { MOCK_BASE_URL, mockFetch } from './mockFetch';
import { SAMPLE_PASSWORD } from './mockStaff';
import { STORAGE_KEY, type MockState } from './mockStore';
import { PretendGoogle } from './PretendGoogle';

export { SampleDataBanner } from './SampleDataBanner';

export function enableMockBackend(): void {
  overrideTransport({ baseUrl: MOCK_BASE_URL, fetchFn: mockFetch, openEvents: openMockEvents });
  setGoogleButton(PretendGoogle);
  setSignInHint(
    `Sample sign-in: owner@example.com or manager@example.com, password ${SAMPLE_PASSWORD}`,
  );
  // Another tab of this browser, such as the owner dashboard, changed something.
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    announce({ type: 'menu.updated' });
    announceOrders(event.oldValue, event.newValue);
  });
}

/** Says which orders are new or different, as the backend's live messages would. */
function announceOrders(before: string | null, after: string | null): void {
  const read = (saved: string | null) =>
    saved ? ((JSON.parse(saved) as Partial<MockState>).orders ?? []) : [];
  const versions = new Map(read(before).map((order) => [order.id, order.version]));
  for (const { id, version, sessionId } of read(after)) {
    if (versions.get(id) !== version) {
      announce({ type: 'order.updated', orderId: id, version }, sessionId);
    }
  }
}
