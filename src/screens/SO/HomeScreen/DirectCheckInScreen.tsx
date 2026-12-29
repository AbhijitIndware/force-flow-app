import {checkInStarted, startCheckoutWatch} from '../../../utils/checkoutWatch';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { flexCol } from '../../../utils/styles';
import { Colors } from '../../../utils/colors';
import { Fonts } from '../../../constants';
import { Size } from '../../../utils/fontSize';
import PageHeader from '../../../components/ui/PageHeader';
import ResultModal, { ResultInfo } from '../../../components/ui/ResultModal';
import { SoAppStackParamList } from '../../../types/Navigation';
import { useDirectCheckInMutation } from '../../../features/base/base-api';
import { getCurrentLocation } from '../../../utils/utils';
import { launchCamera } from '../../../utils/launchCamera';
import {
  AttendanceImage,
  attendanceCameraOptions,
  getAttendanceImage,
  getCameraErrorMessage,
} from '../../../utils/attendanceImage';
import {
  assertServerSuccess,
  getSafeServerMessage,
  getServerBody,
  getServerCode,
  getUserFacingError,
} from '../../../utils/errorMessage';

type Props = {
  navigation: NativeStackNavigationProp<
    SoAppStackParamList,
    'DirectCheckInScreen'
  >;
};

/**
 * Direct attendance check-in (RSM): location (taken automatically), a selfie
 * from the front camera, and what they are working on today. All three are
 * required. No late limit, so no late check-in request here.
 */
const DirectCheckInScreen = ({ navigation }: Props) => {
  const [location, setLocation] = useState<string | null>(null);
  const [locating, setLocating] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<AttendanceImage | null>(null);
  const [remarks, setRemarks] = useState('');
  const [result, setResult] = useState<ResultInfo | null>(null);
  const [checkIn, { isLoading }] = useDirectCheckInMutation();

  const readLocation = useCallback(async () => {
    setLocating(true);
    setLocationError(null);
    try {
      setLocation(await getCurrentLocation());
    } catch (err: any) {
      setLocation(null);
      setLocationError(err?.message || 'Location is not available.');
    } finally {
      setLocating(false);
    }
  }, []);

  useEffect(() => {
    readLocation();
  }, [readLocation]);

  // onTaken: used after a blank_photo refusal to send the check-in again.
  const takeSelfie = (onTaken?: (picked: AttendanceImage) => void) => {
    launchCamera({ ...attendanceCameraOptions, cameraType: 'front' }, res => {
      if (res.didCancel) {return;}
      if (res.errorCode) {
        Toast.show({
          type: 'error',
          text1: 'Camera error',
          text2: getCameraErrorMessage(res),
        });
        return;
      }
      const picked = getAttendanceImage(res.assets?.[0]);
      if (picked.image) {
        setSelfie(picked.image);
        onTaken?.(picked.image);
      }
      else {Toast.show({ type: 'error', text1: picked.error });}
    });
  };

  const canSubmit = !!location && !!selfie && !!remarks.trim() && !isLoading;

  const submit = async (photo = selfie) => {
    if (!location || !photo || !remarks.trim()) {return;}
    try {
      const res = assertServerSuccess(
        await checkIn({
          current_location: location,
          image: photo,
          remarks: remarks.trim(),
        }).unwrap(),
      );
      Toast.show({
        type: 'success',
        text1: getSafeServerMessage(res?.message?.message) ?? 'Checked in',
      });
      // One reading at the RSM day end if still checked in (rule from the reply).
      // On this screen, before leaving it: "Keep ForceFlow running" (at most once a day).
      await checkInStarted(await startCheckoutWatch(res, '', location));
      navigation.goBack();
    } catch (err: any) {
      const message =
        getSafeServerMessage(getServerBody(err)?.message) ??
        getUserFacingError(err, 'Could not check in. Please try again.');
      // The selfie shows nothing (camera covered): take it again and send.
      if (getServerCode(err) === 'blank_photo') {
        setSelfie(null);
        setResult({
          tone: 'warning',
          title: 'Take the photo again',
          message,
          buttonLabel: 'Cancel',
          action: {
            label: 'Open camera',
            // After this popup has closed (iOS can't open the camera over it).
            onPress: () =>
              setTimeout(() => takeSelfie(picked => submit(picked)), 400),
          },
        });
        return;
      }
      setResult({ tone: 'error', title: 'Check-in failed', message });
    }
  };

  return (
    <SafeAreaView style={[flexCol, { flex: 1, backgroundColor: Colors.lightBg }]}>
      <PageHeader title="Attendance Check-In" navigation={() => navigation.goBack()} />
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {/* Location */}
        <Text style={styles.label}>Location</Text>
        <View style={styles.box}>
          <Ionicons
            name={location ? 'location' : 'location-outline'}
            size={20}
            color={location ? '#15803D' : '#64748b'}
          />
          <Text style={styles.boxText}>
            {locating
              ? 'Getting your location...'
              : location
              ? 'Location captured'
              : locationError}
          </Text>
          {locating ? (
            <ActivityIndicator size="small" color={Colors.darkButton} />
          ) : (
            <TouchableOpacity onPress={readLocation} hitSlop={8}>
              <Text style={styles.link}>{location ? 'Refresh' : 'Retry'}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Selfie */}
        <Text style={styles.label}>
          Selfie <Text style={styles.required}>*</Text>
        </Text>
        {selfie ? (
          <View style={styles.selfieWrap}>
            <Image
              source={{ uri: `data:${selfie.mime};base64,${selfie.data}` }}
              style={styles.selfie}
            />
            <TouchableOpacity style={styles.retake} onPress={() => takeSelfie()}>
              <Ionicons name="camera-reverse-outline" size={16} color={Colors.darkButton} />
              <Text style={styles.retakeText}>Retake</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={styles.cameraButton} onPress={() => takeSelfie()}>
            <Ionicons name="camera-outline" size={28} color={Colors.darkButton} />
            <Text style={styles.cameraText}>Take a selfie</Text>
          </TouchableOpacity>
        )}

        {/* Remarks */}
        <Text style={styles.label}>
          What are you working on today? <Text style={styles.required}>*</Text>
        </Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Distributor review in Pune"
          placeholderTextColor="#94a3b8"
          value={remarks}
          onChangeText={setRemarks}
          multiline
        />

        <TouchableOpacity
          style={[styles.submit, !canSubmit && styles.submitDisabled]}
          disabled={!canSubmit}
          onPress={() => submit()}>
          {isLoading ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Text style={styles.submitText}>Check In</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      <ResultModal result={result} onClose={() => setResult(null)} />
    </SafeAreaView>
  );
};

export default DirectCheckInScreen;

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  label: {
    fontFamily: Fonts.medium,
    fontSize: Size.xxs,
    color: Colors.darkButton,
    marginBottom: 6,
    marginTop: 14,
  },
  required: { color: Colors.danger },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.white,
    borderRadius: 10,
    padding: 12,
  },
  boxText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: Size.xxs,
    color: '#334155',
  },
  link: { fontFamily: Fonts.semiBold, fontSize: Size.xxs, color: Colors.orange },
  cameraButton: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 140,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#94a3b8',
    backgroundColor: Colors.white,
  },
  cameraText: { fontFamily: Fonts.medium, fontSize: Size.xxs, color: Colors.darkButton },
  selfieWrap: { alignItems: 'center', gap: 8 },
  selfie: { width: 160, height: 200, borderRadius: 12, backgroundColor: '#e2e8f0' },
  retake: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: Colors.white,
  },
  retakeText: { fontFamily: Fonts.medium, fontSize: Size.xxs, color: Colors.darkButton },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: Colors.white,
    borderRadius: 8,
    padding: 12,
    fontSize: Size.xxs,
    fontFamily: Fonts.regular,
    color: Colors.darkButton,
    minHeight: 90,
    textAlignVertical: 'top',
  },
  submit: {
    backgroundColor: Colors.darkButton,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 20,
  },
  submitDisabled: { opacity: 0.5 },
  submitText: { fontFamily: Fonts.semiBold, fontSize: Size.xs, color: Colors.white },
});
