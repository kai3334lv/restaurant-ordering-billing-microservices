import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
  // The cart and the mock backend live in storage; each test starts with none.
  if (typeof localStorage !== 'undefined') localStorage.clear();
});

// jsdom cannot scroll, and says so loudly. Scrolling is covered by the browser tests.
if (typeof window !== 'undefined') window.scrollTo = () => {};

// jsdom may not implement the dialog methods. Real behaviour is covered by the browser tests.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}
