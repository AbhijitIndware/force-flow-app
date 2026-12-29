import * as Keychain from 'react-native-keychain';
import {User} from '../types/authType';

// The app's key and secret from login, and a few profile fields. No session
// id and no cookies (security retest A12): every call is signed with
// Authorization: Basic api_key:api_secret.
export interface SecureSession {
  emp_id?: string;
  api_key?: string;
  api_secret?: string;
  zone?: string;
  designation?: string;
  user?: User | null;
}

const KEYCHAIN_SERVICE = 'com.softsens.forceflow.auth';
const KEYCHAIN_USERNAME = 'forceflow-session';

let cachedSession: SecureSession | null = null;

// Prefer device-bound storage that never backs up / syncs to the cloud.
const keychainOptions = {
  service: KEYCHAIN_SERVICE,
  ...(Keychain.ACCESSIBLE
    ? {accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY}
    : {}),
};

function parse(raw: string): SecureSession | null {
  try {
    const data = JSON.parse(raw);
    // Signed in = a key and secret. An entry saved by an older version may
    // also hold a sid; it is dropped here and not written back.
    if (
      data &&
      typeof data.api_key === 'string' &&
      data.api_key.length > 0 &&
      typeof data.api_secret === 'string' &&
      data.api_secret.length > 0
    ) {
      return {
        emp_id: typeof data.emp_id === 'string' ? data.emp_id : undefined,
        api_key: typeof data.api_key === 'string' ? data.api_key : undefined,
        api_secret:
          typeof data.api_secret === 'string' ? data.api_secret : undefined,
        zone: typeof data.zone === 'string' ? data.zone : undefined,
        designation:
          typeof data.designation === 'string' ? data.designation : undefined,
        user: data.user ? withoutSid(data.user) : null,
      };
    }
  } catch (error) {
    console.warn('secureStorage: failed to parse stored session', error);
  }
  return null;
}

function withoutSid(user: any) {
  if (!user || typeof user !== 'object') return user;
  const copy = {...user};
  delete copy.sid;
  return copy;
}

export async function saveSecureSession(session: SecureSession): Promise<void> {
  const clean = {...session, user: withoutSid(session.user)};
  cachedSession = clean;
  try {
    await Keychain.setGenericPassword(
      KEYCHAIN_USERNAME,
      JSON.stringify(clean),
      keychainOptions,
    );
  } catch (error) {
    console.warn('secureStorage: failed to write session to Keychain', error);
  }
}

export async function loadSecureSession(): Promise<SecureSession | null> {
  if (cachedSession) {
    return cachedSession;
  }
  try {
    const credentials = await Keychain.getGenericPassword(keychainOptions);
    if (credentials && typeof credentials.password === 'string') {
      cachedSession = parse(credentials.password);
    }
  } catch (error) {
    console.warn('secureStorage: failed to read session from Keychain', error);
  }
  return cachedSession;
}

export async function clearSecureSession(): Promise<void> {
  cachedSession = null;
  try {
    await Keychain.resetGenericPassword(keychainOptions);
  } catch (error) {
    console.warn('secureStorage: failed to clear session from Keychain', error);
  }
}

export function getCachedSecureSession(): SecureSession | null {
  return cachedSession;
}
