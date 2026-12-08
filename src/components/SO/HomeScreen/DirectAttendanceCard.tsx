import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { getCurrentLocation } from '../../../utils/utils';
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
  const { data } = useGetDirectAttendanceStatusQuery(undefined, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });
  const [checkOut] = useDirectCheckOutMutation();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [result, setResult] = useState<ResultInfo | null>(null);

  const status = data?.message?.data;
  if (!status?.allowed) {return null;}

  const log = status.log;
  const checkInTime = formatAttendanceTime(log?.check_in_time);
  const checkOutTime = formatAttendanceTime(log?.check_out_time);

  const doCheckOut = async () => {
    setResult(null);
    setIsCheckingOut(true);
    try {
      let location: string;
      try {
        location = await getCurrentLocation();
      } catch (err: any) {
        Toast.show({
          type: 'error',
          text1: 'Unable to fetch location',
          text2: err?.message,
        });
        return;
      }
      const res = assertServerSuccess(
        await checkOut({ current_location: location }).unwrap(),
      );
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
