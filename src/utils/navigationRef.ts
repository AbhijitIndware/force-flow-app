import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

// A notification tapped while the app was closed arrives before the
// navigator is mounted: keep it and go there once it is ready.
let pending: {name: string; params?: any} | null = null;

export function navigate(name: string, params?: any) {
  if (navigationRef.isReady()) {
    (navigationRef as any).navigate(name, params);
  } else {
    pending = {name, params};
  }
}

/** Call from NavigationContainer's onReady. */
export function flushPendingNavigation() {
  if (pending && navigationRef.isReady()) {
    const {name, params} = pending;
    pending = null;
    (navigationRef as any).navigate(name, params);
  }
}
