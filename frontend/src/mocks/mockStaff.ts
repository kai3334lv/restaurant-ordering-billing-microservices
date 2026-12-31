// Pretend staff sign-in and screen pairing. A real backend keeps passwords hashed, uses httpOnly
// cookies and checks every request; here it is all sample data in the browser.
import type { Device, DeviceKind, PairingCode, StaffSession } from '../lib/api/schemas';
import { randomId } from '../shared/randomId';
import { Refusal } from './mockRefusal';
import type { Body } from './mockRoutes';
import { changeState, readState, sampleIsOff } from './mockStore';

/** Sample accounts only. */
export const SAMPLE_PASSWORD = 'sample-password';
const accounts: Record<string, StaffSession['role']> = {
  'owner@example.com': 'OWNER',
  'manager@example.com': 'MANAGER',
  'admin@example.com': 'ADMIN',
};

const CODE_MINUTES = 10;
const MAX_WRONG = 5;
const LOCKED_MS = 60_000;
const kindNames: Record<DeviceKind, string> = { KITCHEN: 'Kitchen screen', DISPLAY: 'TV screen' };

const asKind = (value: unknown): DeviceKind => {
  if (value !== 'KITCHEN' && value !== 'DISPLAY') throw new Refusal(400, 'VALIDATION_FAILED');
  return value;
};

/** Five wrong passwords or codes lock further tries for a minute, so that nobody can guess. */
function guarded<T>(attempt: () => T | null, refusal: Refusal): T {
  const { wrongTries } = readState();
  if (wrongTries.lockedUntil > Date.now()) throw new Refusal(429, 'TOO_MANY_ATTEMPTS');

  const result = attempt();
  changeState((state) => {
    const count = result === null ? state.wrongTries.count + 1 : 0;
    state.wrongTries =
      count < MAX_WRONG
        ? { count, lockedUntil: 0 }
        : { count: 0, lockedUntil: Date.now() + LOCKED_MS };
  });
  if (result === null) throw refusal;
  return result;
}

export function staffMe(): StaffSession {
  const email = readState().staffEmail;
  const role = email ? accounts[email] : undefined;
  if (!email || !role) throw new Refusal(401, 'UNAUTHENTICATED');
  return { email, role };
}

export function staffLogin(body: Body): StaffSession {
  const email = String(body.email).trim().toLowerCase();
  return guarded(
    () => {
      const role = accounts[email];
      if (!role || body.password !== SAMPLE_PASSWORD) return null;
      changeState((state) => void (state.staffEmail = email));
      return { email, role };
    },
    new Refusal(401, 'INVALID_LOGIN'),
  );
}

export const staffLogout = () => changeState((state) => void (state.staffEmail = null));

/** The paired screen this browser is, unless the owner has removed it. */
export function deviceMe(kind: unknown): Device {
  const { devices, thisDevice } = readState();
  const device = devices.find((candidate) => candidate.id === thisDevice[asKind(kind)]);
  if (!device) throw new Refusal(401, 'UNAUTHENTICATED');
  return device;
}

export const listDevices = () => readState().devices;

export function createPairingCode(body: Body): PairingCode {
  const kind = asKind(body.kind);
  const [random = 0] = crypto.getRandomValues(new Uint32Array(1));
  const code = String(random % 1_000_000).padStart(6, '0');
  const expiresAt = Date.now() + CODE_MINUTES * 60_000;
  changeState((state) => void (state.pairingCodes[kind] = { code, expiresAt }));
  return { code, expiresAt: new Date(expiresAt).toISOString() };
}

/** Adds a screen of this kind, numbered after the ones already there. */
function addDevice(devices: Device[], kind: DeviceKind, id: string): void {
  const numbers = devices
    .filter((device) => device.kind === kind)
    .map((device) => Number(/\d+$/.exec(device.name)?.[0] ?? 0));
  devices.push({
    id,
    kind,
    name: `${kindNames[kind]} ${Math.max(0, ...numbers) + 1}`,
    pairedAt: new Date().toISOString(),
  });
}

export function pairDevice(body: Body): Device {
  const kind = asKind(body.kind);
  return guarded(
    () => {
      const wanted = readState().pairingCodes[kind];
      if (!wanted || wanted.code !== body.code || wanted.expiresAt < Date.now()) return null;
      const id = randomId();
      changeState((state) => {
        delete state.pairingCodes[kind]; // A code works once.
        addDevice(state.devices, kind, id);
        state.thisDevice[kind] = id;
      });
      return deviceMe(kind);
    },
    new Refusal(400, 'PAIRING_CODE_INVALID'),
  );
}

/** The owner is signed in on this browser, so it becomes a screen without a code. */
export function setUpDevice(body: Body): Device {
  const kind = asKind(body.kind);
  const { devices, thisDevice } = readState();
  if (!devices.some((device) => device.id === thisDevice[kind])) {
    const id = randomId();
    changeState((state) => {
      addDevice(state.devices, kind, id);
      state.thisDevice[kind] = id;
    });
  }
  return deviceMe(kind);
}

export function removeDevice(deviceId: string): void {
  if (!readState().devices.some((device) => device.id === deviceId)) {
    throw new Refusal(404, 'NOT_FOUND');
  }
  changeState((state) => {
    state.devices = state.devices.filter((device) => device.id !== deviceId);
  });
}

/** What a manager may not do. The restaurant could choose otherwise; this is the cautious start. */
const ownerOnly = (method: string, path: string) =>
  /^(staff|devices|pairing-codes)(\/|$)/.test(path) ||
  /^bills\/[^/]+\/refund$/.test(path) ||
  (path === 'settings' && method !== 'GET');

/**
 * Turns away anyone who may not make this request. A sign-in alone does not open the kitchen: only a
 * paired kitchen screen can change preparation status.
 */
export function requireStaff(area: string, method: string, path: string): void {
  if (area === 'admin') {
    if (staffMe().role !== 'ADMIN') throw new Refusal(403, 'FORBIDDEN');
    return;
  }
  if (area === 'kitchen') deviceMe('KITCHEN');
  else if (area === 'display') deviceMe('DISPLAY');
  else {
    // The administrator belongs to no restaurant, so sees none of its orders or money.
    const { role } = staffMe();
    if (role === 'ADMIN' || (role === 'MANAGER' && ownerOnly(method, path))) {
      throw new Refusal(403, 'FORBIDDEN');
    }
  }
  if (sampleIsOff()) throw new Refusal(403, 'RESTAURANT_UNAVAILABLE');
}

/** For the test controls and tests: this browser is the owner, a kitchen screen and a TV. */
export function signInEverywhere(): string {
  changeState((state) => {
    state.staffEmail = 'owner@example.com';
    for (const kind of ['KITCHEN', 'DISPLAY'] as const) {
      const id = `this-browser-${kind.toLowerCase()}`;
      if (!state.devices.some((device) => device.id === id)) addDevice(state.devices, kind, id);
      state.thisDevice[kind] = id;
    }
  });
  return 'Signed in as the owner; this browser is also a kitchen screen and a TV.';
}
