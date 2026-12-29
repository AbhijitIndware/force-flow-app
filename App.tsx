import React, {useEffect} from 'react';
import {Linking, Platform, StatusBar, useColorScheme} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {Provider} from 'react-redux';
import {PersistGate} from 'redux-persist/integration/react';
import {LEGACY_PERSIST_KEY, persistor, store} from './src/store/store';
import MainNavigation, {
  FullScreenLoader,
} from './src/screens/MainNavigation/MainNavigation';
import {AppToast} from './src/components/ui-lib/custom-toast';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {PaperProvider} from 'react-native-paper';
import DisclaimerModal from './DisclaimerModal';
import {useNetworkStatus} from './src/hooks/useNetworkStatus';
import {SlowNetworkBanner} from './src/components/ui-lib/slow-network-banner';
import InAppCameraHost from './src/components/ui-lib/in-app-camera-host';
import BootSplash from 'react-native-bootsplash';
import {AppErrorBoundary} from './src/components/ui/AppErrorBoundary';
import {
  getMessaging,
  setBackgroundMessageHandler,
  getInitialNotification,
  onNotificationOpenedApp,
  onMessage,
} from '@react-native-firebase/messaging';
import notifee, {EventType} from '@notifee/react-native';
import {
  displayNotification,
  createNotificationChannel,
  requestFCMPermission,
  onFcmTokenRefresh,
} from './src/utils/fcm';
import {
  navigationRef,
  navigate,
  flushPendingNavigation,
} from './src/utils/navigationRef';
import {openStoreApprovalNotification} from './src/utils/storeApprovalNotification';
import {openDistributorApprovalNotification} from './src/utils/distributorApprovalNotification';
import {fcmApi} from './src/features/fcm/fccm-api';
import {restoreSession} from './src/features/auth/auth';
import {loadSecureSession} from './src/utils/secureStorage';
import {loadDeviceId} from './src/utils/deviceId';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {baseApi} from './src/features/base/base-api';
import {promoterBaseApi} from './src/features/base/promoter-base-api';
import {flushCheckoutWatch, onAutoCheckedOut} from './src/utils/checkoutWatch';
import {StillThereModal} from './src/components/ui/StillThereModal';
import {
  openCheckoutLink,
  openCheckoutReminder,
  openOutstationReminder,
} from './src/utils/checkoutReminder';

// Sunday / holiday work: a request or decision changes what Home allows
// (get_pjp_next_action), so reload it and the day-off status.
function refreshHolidayWork(data?: Record<string, any>) {
  if (data?.type === 'holiday_work' || data?.type === 'holiday_work_status') {
    store.dispatch(baseApi.util.invalidateTags(['HolidayWork', 'PJP']));
  }
  // Store approval: the RSM's count and the store's status change.
  if (data?.type === 'store_approval') {
    store.dispatch(baseApi.util.invalidateTags(['StoreApproval', 'Store']));
  }
}

function handleNotificationPress(data: Record<string, any>) {
  if (!data?.type) return;
  refreshHolidayWork(data);
  switch (data.type) {
    case 'late_checkin':
      navigate('LateCheckinApprovalScreen');
      break;
    case 'late_checkin_status':
      navigate('NotificationListScreen');
      break;
    case 'pjp_reopen':
      navigate('PjpReopenApprovalScreen');
      break;
    case 'pjp_reopen_status':
      // Approved: Home refetches the PJP state on focus.
      navigate('Home');
      break;
    case 'holiday_work':
      navigate('HolidayWorkApprovalScreen');
      break;
    case 'holiday_work_status':
      navigate('Home');
      break;
    case 'expense_claim':
      navigate('ExpenseApprovalScreen');
      break;
    case 'expense_claim_status':
      navigate('ExpenseScreen');
      break;
    case 'leave_application':
      navigate('LeaveApprovalScreen');
      break;
    case 'leave_application_status':
      navigate('LeaveScreen');
      break;
    case 'store_approval':
      openStoreApprovalNotification(data);
      break;
    case 'distributor_approval':
      openDistributorApprovalNotification(data);
      break;
    case 'checkout_reminder':
      openCheckoutReminder(data);
      break;
    case 'outstation_reminder':
      openOutstationReminder(data);
      break;
    default:
      navigate('NotificationListScreen');
  }
}

const firebaseMessaging = getMessaging();

// Register background message handler (fires when app is in background/killed)
// Firebase auto-displays notifications with 'notification' payload (uses custom icon from manifest)
setBackgroundMessageHandler(firebaseMessaging, async remoteMessage => {
  if (remoteMessage.notification) return;
  const title = (remoteMessage.data?.title || 'Notification') as string;
  const body = (remoteMessage.data?.body || '') as string;
  await displayNotification(title, body, remoteMessage.data);
});

// Register Notifee background event handler
notifee.onBackgroundEvent(async ({type, detail}) => {
  const {notification, pressAction} = detail;
  if (type === EventType.PRESS || type === EventType.ACTION_PRESS) {
    handleNotificationPress(notification?.data as Record<string, any>);
  }
});

function App(): React.JSX.Element {
  const [sessionRestored, setSessionRestored] = React.useState(false);

  useEffect(() => {
    requestFCMPermission();
    createNotificationChannel();

    // Restore the session (sid + api credentials) from the secure Keychain
    // before the navigation tree mounts. authSlice is no longer persisted to
    // AsyncStorage, so this is the only cold-start source of truth.
    (async () => {
      // Before any API call: every call carries this install's id (A11).
      await loadDeviceId();
      // Unencrypted state saved by older versions (A13): delete it.
      AsyncStorage.removeItem(LEGACY_PERSIST_KEY).catch(() => {});
      const session = await loadSecureSession();
      store.dispatch(restoreSession(session));
      setSessionRestored(true);
      if (session) {
        // Auto check-out (7.5.0): send anything that waited for the network.
        flushCheckoutWatch();
        // Opened (from closed) by a tap on "Visit in progress": that check-out.
        Linking.getInitialURL()
          .then(url => openCheckoutLink(url))
          .catch(() => {});
      }
    })();

    // The same tap while the app is in the background.
    const linkSub = Linking.addEventListener('url', ({url}) => {
      if (store.getState().persistedReducer.authSlice.api_credentials) {
        openCheckoutLink(url);
      }
    });

    // The phone checked someone out by itself: reload what shows the check-in.
    const unsubscribeAutoCheckout = onAutoCheckedOut(() => {
      store.dispatch(
        baseApi.util.invalidateTags(['PJP', 'Activity', 'DirectAttendance', 'Attendance']),
      );
      store.dispatch(promoterBaseApi.util.invalidateTags(['Promoter']));
    });

    // Handle notification tap when app was opened from a killed state
    getInitialNotification(firebaseMessaging).then(remoteMessage => {
      if (remoteMessage) {
        handleNotificationPress(remoteMessage.data as Record<string, any>);
      }
    });

    // Handle notification tap when app is in background (FCM)
    const unsubscribeOnOpened = onNotificationOpenedApp(
      firebaseMessaging,
      remoteMessage => {
        handleNotificationPress(remoteMessage.data as Record<string, any>);
      },
    );

    // Display foreground FCM messages as local notifications
    const unsubscribeOnMessage = onMessage(
      firebaseMessaging,
      async remoteMessage => {
        const title = (remoteMessage.notification?.title ||
          remoteMessage.data?.title ||
          'Notification') as string;
        const body = (remoteMessage.notification?.body ||
          remoteMessage.data?.body ||
          '') as string;
        // App open: reload at once so Home shows Create PJP after approval
        refreshHolidayWork(remoteMessage.data as Record<string, any>);
        await displayNotification(title, body, remoteMessage.data);
      },
    );

    // Handle Notifee notification press (foreground)
    const unsubscribeNotifee = notifee.onForegroundEvent(({type, detail}) => {
      if (
        (type === EventType.PRESS || type === EventType.ACTION_PRESS) &&
        detail.notification
      ) {
        handleNotificationPress(
          detail.notification.data as Record<string, any>,
        );
      }
    });

    // Re-register FCM token when it refreshes
    const unsubscribeTokenRefresh = onFcmTokenRefresh(async newToken => {
      const deviceOs = Platform.OS === 'ios' ? 'iOS' : 'Android';
      store.dispatch(
        fcmApi.endpoints.registerFcmToken.initiate({
          fcm_token: newToken,
          device_os: deviceOs,
        }),
      );
    });

    return () => {
      unsubscribeAutoCheckout();
      linkSub.remove();
      unsubscribeOnOpened();
      unsubscribeOnMessage();
      unsubscribeNotifee();
      unsubscribeTokenRefresh();
    };
  }, []);
  const isDarkMode = useColorScheme() === 'dark';
  const networkStatus = useNetworkStatus();

  return (
    <AppErrorBoundary>
      <Provider store={store}>
        <PersistGate loading={<FullScreenLoader />} persistor={persistor}>
          <SafeAreaProvider>
            <PaperProvider>
              <SafeAreaView edges={['top']} style={{flex: 1}}>
                <SlowNetworkBanner
                  isVisible={networkStatus.isSlowNetwork}
                  effectiveType={networkStatus.effectiveType}
                />
                <NavigationContainer
                  ref={navigationRef}
                  onReady={() => {
                    BootSplash.hide({fade: true});
                    // A notification tapped while the app was closed.
                    flushPendingNavigation();
                  }}>
                  <StatusBar
                    barStyle={isDarkMode ? 'light-content' : 'dark-content'}
                  />
                  <DisclaimerModal />
                  {sessionRestored ? <MainNavigation /> : <FullScreenLoader />}
                </NavigationContainer>
              </SafeAreaView>
            </PaperProvider>
            <InAppCameraHost />
            {/* Auto check-out's "Still at <place>?" (7.5.0) */}
            {sessionRestored ? <StillThereModal /> : null}
            <AppToast />
          </SafeAreaProvider>
        </PersistGate>
      </Provider>
    </AppErrorBoundary>
  );
}

export default App;
