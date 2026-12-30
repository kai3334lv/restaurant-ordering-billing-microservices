// The "sign in with Google" button. Real Google sign-in needs a client ID and a backend to check
// the result, so neither exists yet. The development mock puts a pretend one here.

import { createElement, type ComponentType } from 'react';

export interface GoogleButtonProps {
  /** Called with the ID token once the customer has chosen an account. */
  onCredential: (credential: string) => void;
  disabled: boolean;
}

let button: ComponentType<GoogleButtonProps> | null = null;

export function setGoogleButton(component: ComponentType<GoogleButtonProps> | null): void {
  button = component;
}

export function GoogleButton(props: GoogleButtonProps) {
  return button
    ? createElement(button, props)
    : createElement('p', null, 'Google sign-in is not set up yet.');
}
