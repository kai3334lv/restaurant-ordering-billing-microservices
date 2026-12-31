// Loads a screen's lists again whenever the backend says something changed.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { watchEvents } from '../lib/realtime/sessionEvents';

/**
 * Listens on `path` and reloads everything saved under `key`. True while messages are arriving, so
 * that the screen can check more often when they are not.
 */
export function useLiveReload(path: string, key: string): boolean {
  const client = useQueryClient();
  const [live, setLive] = useState(false);

  useEffect(() => {
    const reload = () => void client.invalidateQueries({ queryKey: [key] });
    return watchEvents(path, {
      onConnect: () => {
        setLive(true);
        reload();
      },
      onDisconnect: () => setLive(false),
      onEvent: reload,
    });
  }, [client, path, key]);

  return live;
}
