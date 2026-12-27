import {Platform} from 'react-native';
import * as Keychain from 'react-native-keychain';
import {nativeDeviceId} from './deviceSecurity';

// One id per install (security retest A11). Made the first time the app runs,
// kept in the Keychain (its own entry, so logout doesn't remove it) and sent
// as X-Device-Id on every call and as device_id at login. The server uses it
// to sign out one phone without touching the user's others.

const SERVICE = 'com.softsens.forceflow.device';
const USERNAME = 'forceflow-device';
export const DEVICE_ID_HEADER = 'X-Device-Id';

let cached: string | null = null;

const options = {
  service: SERVICE,
  ...(Keychain.ACCESSIBLE
    ? {accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY}
    : {}),
};

// Only where the native module is missing (iOS): a random v4 UUID.
const fallbackUuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });

/** Reads the id, or makes and stores it. Call once at start, before any API call. */
export async function loadDeviceId(): Promise<string> {
  if (cached) return cached;
  try {
    const saved = await Keychain.getGenericPassword(options);
    if (saved && saved.password) {
      cached = saved.password;
      return cached;
    }
  } catch {
    // Unreadable: make a new one below.
  }
  const id = (await nativeDeviceId()) ?? fallbackUuid();
  cached = id;
  try {
    await Keychain.setGenericPassword(USERNAME, id, options);
  } catch {
    // Not saved: this run still uses it; the next start makes another.
  }
  return id;
}

/** The id loaded at start ('' only if loadDeviceId hasn't finished). */
export function getDeviceId(): string {
  return (cached ?? '').slice(0, 140);
}

const titleCase = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** e.g. "Samsung SM-A155F", for the server's list of signed-in devices. */
export function getDeviceLabel(): string {
  const c: any = Platform.constants ?? {};
  if (Platform.OS === 'android') {
    const maker = titleCase(String(c.Manufacturer || c.Brand || '').trim());
    const model = String(c.Model || '').trim();
    return [maker, model.startsWith(maker) ? model.slice(maker.length).trim() : model]
      .filter(Boolean)
      .join(' ') || 'Android phone';
  }
  return c.interfaceIdiom === 'pad' ? 'iPad' : 'iPhone';
}

/** e.g. "Android 14". */
export function getDeviceOs(): string {
  const c: any = Platform.constants ?? {};
  if (Platform.OS === 'android') return `Android ${c.Release ?? Platform.Version}`;
  return `iOS ${c.osVersion ?? Platform.Version}`;
}
