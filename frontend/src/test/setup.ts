import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// Screens can take more than the default second to appear on a busy computer.
configure({ asyncUtilTimeout: 5000 });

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
