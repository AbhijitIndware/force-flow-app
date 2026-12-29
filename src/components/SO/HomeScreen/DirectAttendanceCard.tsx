import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import { Colors } from '../../../utils/colors';
import { Fonts } from '../../../constants';
import { Size } from '../../../utils/fontSize';
import { readCheckoutLocation } from '../../../utils/checkoutLocation';
import { stopCheckoutWatch } from '../../../utils/checkoutWatch';
import { useCheckoutReminder } from '../../../utils/checkoutReminder';
import { useStopWatchWhenClosed } from '../../../hooks/useStopWatchWhenClosed';
import ResultModal, { ResultInfo } from '../../ui/ResultModal';
import {
  useDirectCheckOutMutation,
  useGetDirectAttendanceStatusQuery,
} from '../../../features/base/base-api';
import { formatAttendanceTime } from '../../../types/directAttendanceType';
import {
  assertServerSuccess,
  getSafeServerMessage,
  getUserFacingError,
} from '../../../utils/errorMessage';

/**
 * Attendance of its own (RSM): Check In / Check Out with location, selfie and
 * remarks. Shown only when get_status says `allowed`; the app never checks
 * the designation. PJP and activity check-in still give attendance as before.
 */
export const DirectAttendanceCard: React.FC<{ navigation: any }> = ({
  navigation,
}) => {
  const statusQuery = useGetDirectAttendanceStatusQuery(undefined, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });
  const { data } = statusQuery;
  const [checkOut] = useDirectCheckOutMutation();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [result, setResult] = useState<ResultInfo | null>(null);

  const status = data?.message?.data;

  // Day closed on the server (night close, another phone, the office): stop
  // the phone's watch, once the status has really loaded.
  useStopWatchWhenClosed(
    'rsm_day',
    statusQuery,
    !!status?.can_check_out ||
      (!!status?.log?.check_in_time && !status?.log?.check_out_time),
  );

  // A check-out reminder for the RSM day was tapped: offer the check-out if
  // still checked in (before the early return: hooks run on every render).
  const checkOutRef = useRef<() => void>(() => {});
  useCheckoutReminder(['rsm_day'], !!data, () => {
    if (status?.can_check_out && !status?.log?.check_out_time) {
      Alert.alert('Check out for today?', 'You are still checked in for today.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Check out', onPress: () => checkOutRef.current() },
      ]);
    }
  });

  if (!status?.allowed) {return null;}

  const log = status.log;
  const checkInTime = formatAttendanceTime(log?.check_in_time);
  const checkOutTime = formatAttendanceTime(log?.check_out_time);

  const doCheckOut = async () => {
    setResult(null);
    setIsCheckingOut(true);
    try {
      // Location, accuracy, GPS time and fake-GPS flag; after two failed
      // tries, location_unavailable (7.5.0). null: the user cancelled.
      const location = await readCheckoutLocation();
      if (!location) {
        return;
      }
      const res = assertServerSuccess(await checkOut(location).unwrap());
      stopCheckoutWatch('rsm_day');
      Toast.show({
        type: 'success',
        text1: getSafeServerMessage(res?.message?.message) ?? 'Checked out',
      });
    } catch (err: any) {
      setResult({
        tone: 'error',
        title: 'Check-out failed',
        message: getUserFacingError(err, 'Could not check out. Please try again.'),
      });
    } finally {
      setIsCheckingOut(false);
    }
  };

  checkOutRef.current = doCheckOut;

  let body: React.ReactNode = null;
  if (log?.check_out_time) {
    body = (
      <Text style={styles.line}>
        Checked in {checkInTime} · Checked out {checkOutTime}
      </Text>
    );
  } else if (status.can_check_out) {
    body = (
      <>
        <Text style={styles.line}>Checked in at {checkInTime}</Text>
        {!!log?.remarks && (
          <Text style={styles.remarks} numberOfLines={2}>
            {log.remarks}
          </Text>
        )}
        <TouchableOpacity
          style={[styles.button, isCheckingOut && styles.buttonBusy]}
          disabled={isCheckingOut}
          onPress={() =>
            setResult({
              tone: 'warning',
              title: 'Check out?',
              message: 'Your location will be saved with the check-out.',
              buttonLabel: 'Cancel',
              action: { label: 'Check Out', onPress: doCheckOut },
            })
          }>
          <Text style={styles.buttonText}>
            {isCheckingOut ? 'Checking out...' : 'Check Out'}
          </Text>
          {isCheckingOut ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Ionicons name="log-out-outline" size={22} color={Colors.white} />
          )}
        </TouchableOpacity>
      </>
    );
  } else if (status.can_check_in) {
    body = (
      <TouchableOpacity
        style={styles.button}
        onPress={() => navigation.navigate('DirectCheckInScreen')}>
        <Text style={styles.buttonText}>Check In</Text>
        <Ionicons
          name="chevron-forward-circle-sharp"
          size={24}
          color={Colors.white}
        />
      </TouchableOpacity>
    );
  } else if (status.already_marked || status.message) {
    body = <Text style={styles.line}>{status.message}</Text>;
  }

  if (!body) {return null;}

  return (
    <View style={styles.card}>
      <View style={styles.titleRow}>
        <Ionicons name="finger-print" size={16} color={Colors.white} />
        <Text style={styles.title}>Attendance</Text>
      </View>
      {body}
      <ResultModal result={result} onClose={() => setResult(null)} />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: {
    fontFamily: Fonts.semiBold,
    fontSize: Size.xs,
    color: Colors.white,
  },
  line: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: '#fff',
    marginTop: 6,
  },
  remarks: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: '#ffeaea',
    marginTop: 2,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: Colors.darkButton,
    borderRadius: 12,
    paddingVertical: 13,
    marginTop: 10,
  },
  buttonBusy: { opacity: 0.7 },
  buttonText: {
    fontFamily: Fonts.medium,
    fontSize: Size.xs,
    color: Colors.white,
  },
});
