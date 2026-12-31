// Stands in for the backend's live messages: it hands them straight to whoever is listening.

import type { EventStream } from '../lib/api';
import type { SessionEvent } from '../lib/realtime/sessionEvents';

const listeners = new Set<{ sessionId: string; stream: EventStream }>();

export function openMockEvents(url: string): EventStream {
  const sessionId = /table-sessions\/([^/]+)\/events/.exec(url)?.[1] ?? '';
  const stream: EventStream = {
    readyState: 0,
    onopen: null,
    onmessage: null,
    onerror: null,
    close: () => {
      stream.readyState = 2;
      listeners.delete(listener);
    },
  };
  const listener = { sessionId, stream };
  listeners.add(listener);
  // "Connected" arrives a moment later, after the caller has started listening.
  queueMicrotask(() => {
    if (!listeners.has(listener)) return;
    stream.readyState = 1;
    stream.onopen?.();
  });
  return stream;
}

/**
 * Sends to one visit, or to every visit when no session is given. The kitchen's stream has no
 * visit, and hears everything.
 */
export function announce(event: SessionEvent, sessionId?: string): void {
  for (const listener of listeners) {
    if (sessionId === undefined || listener.sessionId === sessionId || !listener.sessionId) {
      listener.stream.onmessage?.({ data: JSON.stringify(event) });
    }
  }
}
