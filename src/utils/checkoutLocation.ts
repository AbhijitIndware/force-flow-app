import {Alert} from 'react-native';
import {
  AccuratePosition,
  TARGET_LOCATION_ACCURACY,
  getAccuratePosition,
  getSinglePosition,
  isFatalLocationError,
  requestLocationPermission,
} from './utils';

/**
 * The location fields every manual check-out sends (store visit, activity,
 * promoter shift, RSM day; app 7.5.0):
 *
 *   current_location "lat,lon", accuracy_m, gps_time, mock_location
 *
 * or, when the phone could not read a location after two tries,
 * location_unavailable: true. The server records its own time for the
 * check-out; gps_time is only for reference.
 */
export type CheckoutLocationFields =
  | {
      current_location: string;
      accuracy_m: number;
      gps_time: string;
      mock_location: boolean;
    }
  | {location_unavailable: true};

/** How long to wait for a fix before using the last one. */
const FIX_WAIT_MS = 30000;
/** A fix the phone already has is used when it is at most this old. */
const LAST_FIX_MAX_AGE_MS = 5 * 60 * 1000;

type Failure = 'permission' | 'off' | 'no_fix';

/** "2026-12-27 18:02:10", in the phone's time zone. */
export function formatGpsTime(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
    `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
  );
}

function toFields(pos: AccuratePosition): CheckoutLocationFields {
  return {
    current_location: `${pos.latitude},${pos.longitude}`,
    accuracy_m: Math.round(pos.accuracy),
    gps_time: formatGpsTime(pos.timestamp ?? Date.now()),
    mock_location: !!pos.mocked,
  };
}

/** One try: a fresh fix within 30 s, else the phone's last fix from the past 5 minutes. */
async function tryRead(): Promise<AccuratePosition | Failure> {
  if (!(await requestLocationPermission())) {
    return 'permission';
  }
  try {
    // Asks the user to turn location on when it is off (showLocationDialog).
    return await getAccuratePosition(TARGET_LOCATION_ACCURACY, FIX_WAIT_MS);
  } catch (error: any) {
    if (error?.code === 1) {
      return 'permission';
    }
    if (isFatalLocationError(error)) {
      return 'off';
    }
  }
  try {
    const last = await getSinglePosition({
      enableHighAccuracy: false,
      timeout: 3000,
      maximumAge: LAST_FIX_MAX_AGE_MS,
    });
    const age = Date.now() - (last.timestamp ?? 0);
    if (age <= LAST_FIX_MAX_AGE_MS) {
      return last;
    }
  } catch {
    // nothing recent
  }
  return 'no_fix';
}

const RETRY_TEXT: Record<Failure, {title: string; message: string}> = {
  permission: {
    title: 'Allow location',
    message:
      'ForceFlow needs your location to check you out. Allow location access, then tap Try again.',
  },
  off: {
    title: 'Turn on location',
    message: 'Location is off. Turn it on, then tap Try again.',
  },
  no_fix: {
    title: 'Location not found',
    message:
      'Your location could not be read. Move near a door or a window, then tap Try again.',
  },
};

function askToRetry(failure: Failure): Promise<boolean> {
  const {title, message} = RETRY_TEXT[failure];
  return new Promise(resolve => {
    Alert.alert(
      title,
      message,
      [
        {text: 'Cancel', style: 'cancel', onPress: () => resolve(false)},
        {text: 'Try again', onPress: () => resolve(true)},
      ],
      {cancelable: true, onDismiss: () => resolve(false)},
    );
  });
}

/**
 * The location for a check-out. Resolves null only when the user taps Cancel
 * (nothing is sent then). After a second failed try it resolves
 * {location_unavailable: true}, which the server accepts and shows to HR, so
 * the user is never stuck.
 */
export async function readCheckoutLocation(): Promise<CheckoutLocationFields | null> {
  const first = await tryRead();
  if (typeof first !== 'string') {
    return toFields(first);
  }
  if (!(await askToRetry(first))) {
    return null;
  }
  const second = await tryRead();
  if (typeof second !== 'string') {
    return toFields(second);
  }
  return {location_unavailable: true};
}

/** The "lat,lon" of a check-out reading, if it has one. */
export function locationOf(fields: CheckoutLocationFields): string | undefined {
  return 'current_location' in fields ? fields.current_location : undefined;
}
