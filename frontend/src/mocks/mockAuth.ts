// Pretend sign-in and the discount rules. No text message is sent and Google is never contacted.
import type { Me } from '../lib/api/schemas';
import { findBill } from './mockBills';
import { Refusal } from './mockRefusal';
import { changeState, readState, type MockState } from './mockStore';

export const REWARD = { percent: 5, uses: 3 };
export const SAMPLE_CODE = '123456';
const CODE_MINUTES = 5;
const YEAR_MS = 365 * 24 * 3_600_000;

const overAYear = (time: string) => Date.now() - Date.parse(time) >= YEAR_MS;

/** Ten digits, with or without +91 and spaces. */
function readPhone(value: unknown): string {
  const digits = String(value ?? '')
    .replace(/[^\d]/g, '')
    .replace(/^91(?=\d{10}$)/, '');
  if (digits.length !== 10) throw new Refusal(400, 'VALIDATION_FAILED');
  return digits;
}

/** The signed-in account, if it still has a phone number. */
export function signedInEmail(state: MockState = readState()): string | null {
  const email = state.signedIn;
  return email && state.accounts[email]?.phone ? email : null;
}

export function me(): Me {
  const state = readState();
  const email = signedInEmail(state);
  const phone = email ? state.accounts[email]!.phone : state.verifiedPhone;
  const link = state.verifiedPhone ? state.links[state.verifiedPhone] : undefined;
  return {
    signedIn: email !== null,
    phone: phone ? `••••••${phone.slice(-4)}` : null,
    email: email ?? state.verifiedEmail,
    needsGoogle: !email && !!link && overAYear(link.linkedAt),
  };
}

/** Works out who this is from whatever has been verified so far. */
function settle(state: MockState): void {
  const { verifiedPhone: phone, verifiedEmail: email } = state;

  if (phone && email) {
    const link = state.links[phone];
    const other = link && link.email !== email ? link : undefined;
    if (other && !overAYear(other.linkedAt)) return; // Refused by the caller.
    // Whoever had the number before keeps their history, without the number.
    if (other) state.accounts[other.email] = { phone: null };
    if (!link || other) state.links[phone] = { email, linkedAt: new Date().toISOString() };
    state.accounts[email] = { phone };
    state.signedIn = email;
    return;
  }

  // A returning customer can prove either one alone.
  if (phone) {
    const link = state.links[phone];
    const current = link && state.accounts[link.email]?.phone === phone;
    if (current && !overAYear(link.linkedAt)) state.signedIn = link.email;
  }
  if (email && state.accounts[email]?.phone) state.signedIn = email;
}

export function sendCode(value: unknown): void {
  const phone = readPhone(value);
  changeState((state) => {
    state.code = { phone, expiresAt: Date.now() + CODE_MINUTES * 60_000 };
  });
}

export function verifyCode(value: unknown, code: unknown): Me {
  const phone = readPhone(value);
  const sent = readState().code;
  if (!sent || sent.phone !== phone || code !== SAMPLE_CODE) throw new Refusal(422, 'OTP_INVALID');
  if (sent.expiresAt < Date.now()) throw new Refusal(422, 'OTP_EXPIRED');

  const { verifiedEmail: email, links } = readState();
  const link = links[phone];
  if (email && link && link.email !== email && !overAYear(link.linkedAt)) {
    throw new Refusal(409, 'IDENTITY_IN_USE');
  }
  changeState((state) => {
    state.code = null;
    state.verifiedPhone = phone;
    settle(state);
  });
  return me();
}

export function google(credential: unknown): Me {
  const email = /^sample:(\S+@example\.com)$/.exec(String(credential))?.[1];
  if (!email) throw new Refusal(401, 'SIGN_IN_FAILED');

  const { verifiedPhone: phone, links } = readState();
  const link = phone ? links[phone] : undefined;
  if (link && link.email !== email && !overAYear(link.linkedAt)) {
    throw new Refusal(409, 'IDENTITY_IN_USE');
  }
  changeState((state) => {
    state.verifiedEmail = email;
    settle(state);
  });
  return me();
}

export function logout(): Me {
  changeState((state) => {
    state.signedIn = state.verifiedPhone = state.verifiedEmail = state.code = null;
  });
  return me();
}

/**
 * Discounts left for an account. An order holds one until it is cancelled, rejected or its bill is
 * refunded in full, so three unpaid orders cannot turn into more than three discounts.
 */
export function remaining(email: string): number {
  const used = readState().orders.filter(
    (order) =>
      order.rewardTo === email &&
      order.status !== 'CANCELLED' &&
      order.status !== 'REJECTED' &&
      findBill(order.sessionId, order.billId).status !== 'REFUNDED',
  ).length;
  return Math.max(0, REWARD.uses - used);
}

export function reward() {
  const email = signedInEmail();
  return { reward: { ...REWARD, remaining: email ? remaining(email) : null } };
}
