import {DeviceEventEmitter, NativeModules, Platform} from 'react-native';

// Native runtime protection (android/.../security). Android only: on iOS, or
// a build without the module, the check reports a clean device.

export type DeviceCheck = {
  compromised: boolean;
  rooted?: boolean;
  frida?: boolean;
  hooked?: boolean;
  debugger?: boolean;
  emulator?: boolean;
  reasons: string[];
};

const Native = NativeModules.DeviceSecurity as
  | {
      check: () => Promise<DeviceCheck>;
      exitApp: () => void;
      newDeviceId: () => Promise<string>;
    }
  | undefined;

/** Root, Frida / objection, Xposed, debugger, emulator (security retest A1). */
export async function checkDevice(): Promise<DeviceCheck> {
  if (!Native) return {compromised: false, reasons: []};
  try {
    return await Native.check();
  } catch {
    return {compromised: false, reasons: []};
  }
}

export function exitApp() {
  Native?.exitApp();
}

export async function nativeDeviceId(): Promise<string | null> {
  try {
    return Native ? await Native.newDeviceId() : null;
  } catch {
    return null;
  }
}

/** A tap arrived while another app drew over this one (Android, A2). */
export function onScreenOverlay(listener: () => void): () => void {
  if (Platform.OS !== 'android') return () => {};
  const sub = DeviceEventEmitter.addListener('DeviceSecurityOverlay', listener);
  return () => sub.remove();
}
