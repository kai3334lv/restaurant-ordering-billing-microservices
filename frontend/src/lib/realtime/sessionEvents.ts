// Live updates. Messages only say what changed.
import { openEventStream, type EventStream } from '../api';
import { z } from '../zod';

const eventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('order.updated'), orderId: z.string(), version: z.int() }),
  z.object({ type: z.literal('bill.updated'), billId: z.string(), version: z.int() }),
  z.object({ type: z.literal('menu.updated') }),
]);
export type SessionEvent = z.infer<typeof eventSchema>;

/** How long to wait before opening again a connection the browser has given up on. */
const REOPEN_MS = 30_000;

interface Handlers {
  /** Also called after every reconnection, as messages may have been missed. */
  onConnect: () => void;
  onDisconnect: () => void;
  onEvent: (event: SessionEvent) => void;
}

/** One customer's own orders, bills and menu. */
export const watchSession = (sessionId: string, handlers: Handlers) =>
  watchEvents(`/v1/public/table-sessions/${encodeURIComponent(sessionId)}/events`, handlers);

/** Listens until the returned function is called. */
export function watchEvents(path: string, handlers: Handlers): () => void {
  let stream: EventStream | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const open = () => {
    stream = openEventStream(path);
    if (!stream) return handlers.onDisconnect();

    stream.onopen = handlers.onConnect;
    stream.onerror = () => {
      handlers.onDisconnect();
      // Usually the browser reconnects by itself. After a refusal from the server it does not.
      if (stream?.readyState === 2) timer = setTimeout(open, REOPEN_MS);
    };
    stream.onmessage = ({ data }) => {
      let message: unknown;
      try {
        message = JSON.parse(data);
      } catch {
        return;
      }
      // Kinds of message added later are ignored.
      const event = eventSchema.safeParse(message);
      if (event.success) handlers.onEvent(event.data);
    };
  };

  open();
  return () => {
    clearTimeout(timer);
    stream?.close();
  };
}
