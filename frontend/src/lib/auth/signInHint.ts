// A line under the staff sign-in form. It is empty in the real app; the development mock puts its
// sample sign-in here, so that nobody has to look it up.
let hint = '';

export function setSignInHint(text: string): void {
  hint = text;
}

export const signInHint = () => hint;
