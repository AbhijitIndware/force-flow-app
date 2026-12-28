import {Alert, DeviceEventEmitter, NativeModules, Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {apiBaseUrl} from '../features/apiBaseUrl';
import {getCachedSecureSession} from './secureStorage';
import {getDeviceId} from './deviceId';

/**
 * Auto check-out from the phone (app 7.5.0, Android only). Every check-in
 * reply (store visit, activity, promoter shift, RSM day) carries
 * `auto_checkout_rule`; the native service (android/.../checkout) follows it
 * until the user checks out. Nothing is hard-coded here: distance, minutes
 * and end time all come from the server's Salesforce Settings.
 */

export type CheckoutKind =
  | 'store_visit'
  | 'activity'
  | 'promoter_shift'
  | 'rsm_day';

export type AutoCheckoutRule = {
  kind: CheckoutKind;
  id: string;
  server_time: string;
  mode: 'on_leaving' | 'at_end' | 'none';
  radius_m?: number;
  /** Outside this long without a break -> "Still there?" (outside_minutes: old name). */
  ask_after_minutes?: number;
  outside_minutes?: number;
  /** No answer within this -> checked out. */
  answer_minutes?: number;
  reading_minutes?: number;
  max_accuracy_m?: number;
  loud_bell?: boolean;
  end_time?: string;
};

/** A "Still at <place>?" question from the phone's auto check-out. */
export type StillThereQuestion = {
  kind: CheckoutKind;
  id: string;
  label: string;
  answerMinutes: number;
  open: boolean;
};

const Native = (Platform.OS === 'android'
  ? NativeModules.CheckoutWatch
  : undefined) as
  | {
      configure: (url: string, auth: string, deviceId: string) => void;
      start: (rule: string, label: string, centre: string | null) => Promise<boolean>;
      stop: (kind: string) => void;
      clear: () => void;
      flush: () => void;
      isIgnoringBatteryOptimizations: () => Promise<boolean>;
      requestIgnoreBatteryOptimizations: () => void;
      openQuestions: () => Promise<StillThereQuestion[]>;
      answer: (kind: string, id: string, stillHere: boolean) => Promise<boolean>;
    }
  | undefined;

export const AUTO_CHECKOUT_URL = `${apiBaseUrl}/method/salesforce_automation.mobile_app_apis.pjp_apis.auto_checkout.auto_check_out`;

const KINDS: CheckoutKind[] = ['store_visit', 'activity', 'promoter_shift', 'rsm_day'];
const BATTERY_ASKED_KEY = 'checkoutWatch.batteryAsked';
const CLOSED_EVENT = 'CheckoutWatchClosed';

/** The rule from a check-in reply (inside Frappe's `message`, next to `success`). */
export function ruleFrom(reply: any): AutoCheckoutRule | null {
  const rule = reply?.message?.auto_checkout_rule ?? reply?.auto_checkout_rule;
  if (!rule || !KINDS.includes(rule.kind) || !rule.id) {
    return null;
  }
  return rule as AutoCheckoutRule;
}

/** How the service reaches the server: the same Authorization and X-Device-Id as every call. */
export function configureCheckoutWatch() {
  const session = getCachedSecureSession();
  if (!Native || !session?.api_key || !session?.api_secret) {
    return;
  }
  Native.configure(
    AUTO_CHECKOUT_URL,
    `Basic ${btoa(`${session.api_key}:${session.api_secret}`)}`,
    getDeviceId(),
  );
}

/**
 * After a successful check-in. `label` is what the notification shows (store
 * or activity); `centre` is the "lat,lon" sent with the check-in. With mode
 * "none" (switch off, a Work From Home activity, an online meeting) nothing
 * is started.
 */
export async function startCheckoutWatch(
  reply: any,
  label: string,
  centre?: string | null,
): Promise<void> {
  const rule = ruleFrom(reply);
  if (!Native || !rule) {
    return;
  }
  if (rule.mode === 'none') {
    Native.stop(rule.kind);
    return;
  }
  try {
    configureCheckoutWatch();
    const started = await Native.start(JSON.stringify(rule), label ?? '', centre ?? null);
    if (started) {
      await askOnceToRunInBackground();
    }
  } catch {
    // The check-in itself has gone through; the server closes it as before.
  }
}

/** The user checked out themselves: stop watching that kind of check-in. */
export function stopCheckoutWatch(kind: CheckoutKind) {
  Native?.stop(kind);
}

/** Logout: stop the service and forget what it kept. */
export function clearCheckoutWatch() {
  Native?.clear();
}

/** Send any auto check-out that was waiting for the network. */
export function flushCheckoutWatch() {
  configureCheckoutWatch();
  Native?.flush();
}

/** The phone checked someone out by itself. */
export function onAutoCheckedOut(
  listener: (event: {kind: CheckoutKind; id: string}) => void,
): () => void {
  if (!Native) {
    return () => {};
  }
  const sub = DeviceEventEmitter.addListener(CLOSED_EVENT, listener);
  return () => sub.remove();
}

const QUESTION_EVENT = 'CheckoutWatchQuestion';

/** A "Still there?" question opened (open: true) or went away. */
export function onStillThereQuestion(
  listener: (question: StillThereQuestion) => void,
): () => void {
  if (!Native) {
    return () => {};
  }
  const sub = DeviceEventEmitter.addListener(QUESTION_EVENT, listener);
  return () => sub.remove();
}

/** Questions waiting for an answer (e.g. the app was opened from one). */
export async function openStillThereQuestions(): Promise<StillThereQuestion[]> {
  try {
    return (await Native?.openQuestions()) ?? [];
  } catch {
    return [];
  }
}

/** I'm still here (true) or Check out now (false). False if it was no longer open. */
export async function answerStillThere(
  question: Pick<StillThereQuestion, 'kind' | 'id'>,
  stillHere: boolean,
): Promise<boolean> {
  try {
    return (await Native?.answer(question.kind, question.id, stillHere)) ?? false;
  } catch {
    return false;
  }
}

/**
 * Battery savers (Xiaomi, Oppo, Vivo, Realme...) stop background services.
 * Asked once, the first time a check-in service starts.
 */
async function askOnceToRunInBackground() {
  if (!Native) {
    return;
  }
  try {
    if (await Native.isIgnoringBatteryOptimizations()) {
      return;
    }
    if (await AsyncStorage.getItem(BATTERY_ASKED_KEY)) {
      return;
    }
    await AsyncStorage.setItem(BATTERY_ASKED_KEY, '1');
  } catch {
    return;
  }
  Alert.alert(
    'Keep ForceFlow running',
    'While you are checked in, ForceFlow checks you out when you leave. ' +
      'Your phone may stop it to save battery. On the next screen, tap Allow ' +
      'so the check-in keeps running.',
    [
      {text: 'Not now', style: 'cancel'},
      {text: 'Continue', onPress: () => Native.requestIgnoreBatteryOptimizations()},
    ],
  );
}
