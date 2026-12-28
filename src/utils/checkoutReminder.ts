import {useCallback, useEffect, useState} from 'react';
import {DeviceEventEmitter} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {store} from '../store/store';
import {baseApi} from '../features/base/base-api';
import {promoterBaseApi} from '../features/base/promoter-base-api';
import {navigate} from './navigationRef';
import type {CheckoutKind} from './checkoutWatch';

/**
 * Reminder pushes from the server (app 7.5.0), tapped as a push or on the
 * notification page:
 *
 *   {type: "checkout_reminder", kind, id, action: "check_out"}
 *     open the check-out for that check-in; if it is already checked out,
 *     Home.
 *   {type: "outstation_reminder", pjp, action: "mark_outstation"}
 *     open the PJP, which shows "Staying out tonight? Mark as outstation".
 *
 * The screen that owns the check-in (SO Home: store visit and activity; the
 * RSM attendance card; promoter Home) picks the reminder up once its status
 * has loaded, through useCheckoutReminder.
 */

export type CheckoutReminder = {kind: CheckoutKind; id?: string};

const TAP_EVENT = 'CheckoutReminderTap';
let pending: CheckoutReminder | null = null;

export function openCheckoutReminder(data?: Record<string, any>) {
  const kind = data?.kind as CheckoutKind | undefined;
  // The check-in may have changed since the reminder was sent: reload.
  store.dispatch(
    baseApi.util.invalidateTags(['PJP', 'Activity', 'DirectAttendance']),
  );
  store.dispatch(promoterBaseApi.util.invalidateTags(['Promoter']));
  if (kind) {
    pending = {kind, id: data?.id};
  }
  // Home is a tab inside the "Home" stack screen, for SO and promoter alike.
  navigate('Home', {screen: 'HomeScreen'});
  DeviceEventEmitter.emit(TAP_EVENT);
}

export function openOutstationReminder(data?: Record<string, any>) {
  store.dispatch(baseApi.util.invalidateTags(['PJP']));
  if (data?.pjp) {
    navigate('PjpDetailScreen', {details: {pjp_daily_store_id: data.pjp}});
  } else {
    navigate('Home', {screen: 'HomeScreen'});
  }
}

/**
 * Hands a tapped reminder of one of `kinds` to `handle`, once `ready` (the
 * screen's check-in status has loaded). `handle` decides: open the check-out
 * when still checked in, or nothing (the user is already on Home).
 */
export function useCheckoutReminder(
  kinds: CheckoutKind[],
  ready: boolean,
  handle: (reminder: CheckoutReminder) => void,
) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(TAP_EVENT, () =>
      setTick(t => t + 1),
    );
    return () => sub.remove();
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!ready || !pending || !kinds.includes(pending.kind)) {
        return;
      }
      const reminder = pending;
      pending = null;
      handle(reminder);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ready, tick, kinds.join(',')]),
  );
}
