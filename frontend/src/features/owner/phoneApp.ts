// What lets the phone app be installed: its service worker and the browser's own "install"
// question. The manifest is linked by PhoneScreen. No other page has these, so customers are never
// asked to install anything.

import { useEffect, useSyncExternalStore } from 'react';

/** Chrome and other Android browsers send this; iPhone uses "Add to Home Screen" instead. */
interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}

let offered: InstallPrompt | null = null;
const listeners = new Set<() => void>();

function offer(prompt: InstallPrompt | null) {
  offered = prompt;
  listeners.forEach((listener) => listener());
}

// Listened for as soon as the app's code arrives, so that an early offer is not lost.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  offer(event as InstallPrompt);
});
window.addEventListener('appinstalled', () => offer(null));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** A function that installs the app, or null when the browser is not offering to. */
export function useInstall() {
  const prompt = useSyncExternalStore(subscribe, () => offered);
  if (!prompt) return null;
  return () => {
    // Each offer can be used once.
    offer(null);
    void prompt.prompt();
  };
}

/**
 * True on an iPhone or iPad that is showing the app in the browser. Those never offer to install,
 * so the screen has to say how.
 */
export function needsIphoneSteps() {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const onHomeScreen =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as { standalone?: boolean }).standalone === true;
  return apple && !onHomeScreen;
}

export function useServiceWorker() {
  useEffect(() => {
    // Not there over plain http. Without it there are no alerts; the list and Accept still work.
    void navigator.serviceWorker?.register('/phone-sw.js', { scope: '/phone' }).catch(() => {});
  }, []);
}
