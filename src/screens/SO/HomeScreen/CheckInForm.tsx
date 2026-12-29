import {checkInStarted, startCheckoutWatch} from '../../../utils/checkoutWatch';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import moment from 'moment';
import Toast from 'react-native-toast-message';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Colors } from '../../../utils/colors';
import { SoAppStackParamList } from '../../../types/Navigation';
import { flexCol } from '../../../utils/styles';
import {
  getCurrentPositionWithAccuracy,
  LOW_LOCATION_ACCURACY,
  formatStoreDistance,
  getStoreLabel,
  requestLocationPermission,
  windowWidth,
} from '../../../utils/utils';
import { useFormik } from 'formik';
import { checkInSchema } from '../../../types/schema';
import { useAppDispatch, useAppSelector } from '../../../store/hook';
import {
  setSelectedStore,
  useAddCheckInMutation,
  useGetDailyPjpByIdQuery,
  useLocationVerificationMutation,
} from '../../../features/base/base-api';
import { useCurrentLocation } from '../../../hooks/useCurrentLocation';

import PageHeader from '../../../components/ui/PageHeader';
import ResultModal, { ResultInfo } from '../../../components/ui/ResultModal';
import LoadingScreen from '../../../components/ui/LoadingScreen';
import ReusableDropdown from '../../../components/ui-lib/resusable-dropdown';
import AddCheckInForm from '../../../components/SO/Home/check-in-form';
import { imageBaseUrl } from '../../../features/apiBaseUrl';
import {
  getUserFacingError,
  getSafeServerMessage,
  getServerBody,
  getServerCode,
} from '../../../utils/errorMessage';

// ─── Types ────────────────────────────────────────────────────────────────────

type NavigationProp = NativeStackNavigationProp<
  SoAppStackParamList,
  'CheckInForm'
>;

type Props = {
  navigation: NavigationProp;
  route: any;
};

// ─── Constants ────────────────────────────────────────────────────────────────

const INITIAL_VALUES = {
  store: '',
  image: { mime: '', data: '' },
  current_location: '',
  bypass_store_category: 'True',
  store_image: { mime: '', data: '' },
};

// ─── Component ────────────────────────────────────────────────────────────────

const CheckInForm = ({ navigation }: Props) => {
  const [loading, setLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationVerified, setLocationVerified] = useState(false);
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<any>(null);
  // Blank selfie refused: the camera opens again, and the new photo goes
  // back through the confirm step.
  const [retakeSelfie, setRetakeSelfie] = useState(0);
  const [retakePending, setRetakePending] = useState(false);
  // The server's refusal, shown in full in a card.
  const [refusal, setRefusal] = useState<ResultInfo | null>(null);

  const scrollY = useRef(new Animated.Value(0)).current;
  const dispatch = useAppDispatch();

  // ── Selectors ───────────────────────────────────────────────────────────────
  const pjpInitializedData = useAppSelector(
    s => s.persistedReducer.pjpSlice.pjpInitializedData,
  );
  const selectedStore = useAppSelector(
    s => s.persistedReducer.pjpSlice.selectedStore,
  );
  const pjpWorkflowData = useAppSelector(
    s => s.persistedReducer.pjpSlice.pjpWorkflowData,
  );

  // ── Nearest first ───────────────────────────────────────────────────────────
  // The PJP's stores with the server's distance from the phone, nearest
  // first. Status still comes from the workflow data; without a location
  // (or while this loads) the list keeps the workflow order, as before.
  const pjpId = pjpWorkflowData?.pjp_data?.pjp_details?.name;
  const { here, locating } = useCurrentLocation(!!pjpId);
  const { data: nearestData } = useGetDailyPjpByIdQuery(
    { id: pjpId ?? '', current_location: here },
    { skip: !pjpId || locating || !here },
  );
  const nearest = new Map(
    (nearestData?.message?.data?.stores ?? []).map((s, i) => [
      s.store_id,
      { rank: i, distance_m: s.distance_m },
    ]),
  );

  // ── Derived data ────────────────────────────────────────────────────────────
  const storeDailyList = (pjpWorkflowData?.pjp_data?.stores ?? [])
    .filter(s => s.status !== 'Completed')
    .map((s, i) => ({ s, i, near: nearest.get(s.store) }))
    // Server order; stores it didn't return keep their place at the end.
    .sort(
      (a, b) =>
        (a.near?.rank ?? Infinity) - (b.near?.rank ?? Infinity) || a.i - b.i,
    )
    .map(({ s, near }) => {
      const distance = formatStoreDistance(near?.distance_m);
      return {
        label: getStoreLabel(s),
        value: s.store,
        disabled: s.status === 'Visited',
        imageUrl: s.store_image
          ? `${imageBaseUrl}${s.store_image}`
          : undefined,
        subLabel: distance?.text,
        subLabelMuted: distance?.muted,
      };
    });

  const storesWithoutImage = new Set(
    (pjpWorkflowData?.pjp_data?.stores ?? [])
      .filter(s => !s.store_image && s.status !== 'Completed')
      .map(s => s.store),
  );

  const pjpDate = pjpInitializedData?.message?.data?.date;
  const formattedDate = pjpDate
    ? moment(pjpDate).format('dddd, DD MMM YYYY')
    : 'Today';

  // ── Mutations ───────────────────────────────────────────────────────────────
  const [verifyLocation] =
    useLocationVerificationMutation();
  const [addCheckIn] = useAddCheckInMutation();

  // ── Formik ──────────────────────────────────────────────────────────────────
  const {
    values,
    errors,
    touched,
    handleChange,
    handleBlur,
    handleSubmit,
    setFieldValue,
  } = useFormik({
    initialValues: INITIAL_VALUES,
    validationSchema: checkInSchema,
    onSubmit: async formValues => {
      if (
        storesWithoutImage.has(formValues.store) &&
        !formValues.store_image?.data
      ) {
        Toast.show({
          type: 'error',
          text1: '❌ Please capture a store image before check-in',
        });
        return;
      }

      try {
        setLoading(true);

        setPendingPayload({
          store: formValues.store,
          image: formValues.image,
          current_location: formValues.current_location,
          bypass_store_category: formValues.bypass_store_category,
          ...(storesWithoutImage.has(formValues.store) && formValues.store_image?.data
            ? { store_image: formValues.store_image }
            : {}),
        });

        setConfirmModalVisible(true);
      } catch {
        Toast.show({ type: 'error', text1: '❌ Unable to prepare check-in' });
      } finally {
        setLoading(false);
      }
    },
  });

  // ── Helpers ─────────────────────────────────────────────────────────────────

  const handleVerifyLocation = async () => {
    if (!selectedStore) {
      Toast.show({
        type: 'error',
        text1: '❌ Please select a store before verifying location',
      });
      return;
    }
    setLocationLoading(true)
    try {
      const { latitude, longitude, accuracy } =
        await getCurrentPositionWithAccuracy();
      const location = `${latitude},${longitude}`;
      setFieldValue('current_location', location);
      const isLowAccuracy = accuracy > LOW_LOCATION_ACCURACY;

      const res = await verifyLocation({
        store: selectedStore,
        current_location: location,
        validate_location: true,
      }).unwrap();

      const valid = res?.message?.data?.location_validation?.valid;
      if (valid) {
        Toast.show({ type: 'success', text1: '✅ Location verified' });
        setLocationVerified(true);
      } else {
        Toast.show({
          type: 'error',
          text1: '❌ Location verification failed',
          text2: isLowAccuracy
            ? `Weak GPS signal (±${Math.round(accuracy)} m). Move near the store entrance and verify again.`
            : res?.message?.data?.location_validation?.message ??
              'Please try again later.',
        });
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: '❌ Verification error',
        text2: getUserFacingError(err, 'Please try again later.'),
      });
    } finally {
      setLocationLoading(false)
    }
  };

  const handleConfirmCheckIn = async () => {
    if (!pendingPayload) return;

    try {
      setLoading(true);
      const res = await addCheckIn(pendingPayload).unwrap();

      if (res?.message?.success) {
        Toast.show({
          type: 'success',
          text1: getSafeServerMessage(res.message.message) ?? 'Success',
          position: 'top',
        });
        // Auto check-out when the user leaves the outlet (rule from the reply).
        const storeName = (pjpWorkflowData?.pjp_data?.stores ?? []).find(
          s => s.store === pendingPayload.store,
        )?.store_name;
        setConfirmModalVisible(false);
        // On this screen, before leaving it: "Keep ForceFlow running" (at most once a day).
        await checkInStarted(
          await startCheckoutWatch(res, storeName ?? '', pendingPayload.current_location),
        );
        setPendingPayload(null);
        setLocationVerified(false);
        navigation.replace('AddSaleScreen');
      } else {
        showRefusal(res, 'Something went wrong');
      }
    } catch (err: any) {
      showRefusal(err, 'Internal Server Error');
    } finally {
      setLoading(false);
      setConfirmModalVisible(false);
    }
  };

  // The server's reason, in full: not a shop, too far from the last
  // check-in, or a blank selfie (then the camera opens again).
  const showRefusal = (resOrError: any, fallback: string) => {
    const message =
      getSafeServerMessage(getServerBody(resOrError)?.message) ??
      getUserFacingError(resOrError, fallback);
    const code = getServerCode(resOrError);
    let info: ResultInfo;
    if (code === 'blank_photo') {
      setPendingPayload(null);
      setFieldValue('image', { mime: '', data: '' });
      info = {
        tone: 'warning',
        title: 'Take the photo again',
        message,
        buttonLabel: 'Cancel',
        action: {
          label: 'Open camera',
          // After this card has closed (iOS can't open the camera over it).
          onPress: () =>
            setTimeout(() => {
              setRetakePending(true);
              setRetakeSelfie(n => n + 1);
            }, 400),
        },
      };
    } else {
      info = {
        tone: 'error',
        title:
          code === 'not_a_shop'
            ? 'Not a shop'
            : code === 'impossible_travel'
            ? 'Check-in not possible'
            : code === 'store_not_approved'
            ? 'Store not approved yet'
            : 'Check-in not done',
        message,
      };
    }
    // The confirm popup is closing; iOS can't open the next one meanwhile.
    setTimeout(() => setRefusal(info), Platform.OS === 'ios' ? 400 : 0);
  };

  // The new selfie after a blank one: back to the confirm step.
  useEffect(() => {
    if (retakePending && values.image?.data) {
      setRetakePending(false);
      handleSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retakePending, values.image?.data]);

  const dismissConfirmModal = () => {
    setConfirmModalVisible(false);
    setPendingPayload(null);
    setLocationVerified(false);
  };

  useEffect(() => {
    if (selectedStore) setFieldValue('store', selectedStore);
  }, [selectedStore]);

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={[flexCol, styles.screen]}>
      <PageHeader title="Check In" navigation={() => navigation.goBack()} />

      {!pjpWorkflowData ? (
        <LoadingScreen />
      ) : storeDailyList.length === 0 ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <NoPjpState
            formattedDate={formattedDate}
            onAddPjp={() => navigation.navigate('AddPjpScreen')}
          />
        </ScrollView>
      ) : (
        <>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled">
            {/* Store selector */}
            <View style={styles.selectorPad}>
              <ReusableDropdown
                label="Store"
                field="value"
                value={values.store}
                data={storeDailyList}
                error={touched.store && errors.store}
                disabled={locationVerified}
                onChange={(val: string) => {
                  dispatch(setSelectedStore(val));
                  setFieldValue('store', val);
                }}
              />
            </View>

            {/* Check-in form, once the location is verified */}
            {locationVerified ? (
              <AddCheckInForm
                values={values}
                errors={errors}
                touched={touched}
                handleChange={handleChange}
                handleBlur={handleBlur}
                setFieldValue={setFieldValue}
                scrollY={scrollY}
                storeList={storeDailyList}
                needsStoreImage={storesWithoutImage.has(values.store)}
                retakeSelfie={retakeSelfie}
              />
            ) : null}
          </ScrollView>

          {/* Confirm check-in modal */}
          <ConfirmCheckInModal
            visible={confirmModalVisible}
            loading={loading}
            payload={pendingPayload}
            onCancel={dismissConfirmModal}
            onConfirm={handleConfirmCheckIn}
          />

          {/* Fixed footer: Verify Location, then Check In */}
          <View style={styles.footer}>
            {!locationVerified ? (
              <TouchableOpacity
                style={[styles.submitBtn, locationLoading && styles.disabledBtn]}
                onPress={handleVerifyLocation}
                disabled={locationLoading}>
                {locationLoading ? (
                  <ActivityIndicator size="small" color={Colors.white} />
                ) : (
                  <Text style={styles.submitText}>Verify Location</Text>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.submitBtn, loading && styles.disabledBtn]}
                onPress={() => handleSubmit()}
                disabled={loading}>
                {loading ? (
                  <ActivityIndicator size="small" color={Colors.white} />
                ) : (
                  <Text style={styles.submitText}>Check In</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        </>
      )}
      <ResultModal result={refusal} onClose={() => setRefusal(null)} />
    </SafeAreaView>
  );
};

export default CheckInForm;

// ─── Sub-components ───────────────────────────────────────────────────────────

const NoPjpState = ({
  formattedDate,
  onAddPjp,
}: {
  formattedDate: string;
  onAddPjp: () => void;
}) => (
  <View style={emptyStyles.container}>
    <Text style={emptyStyles.title}>No PJP Available</Text>
    <Text style={emptyStyles.date}>{formattedDate}</Text>
    <Text style={emptyStyles.description}>
      You don't have a Daily PJP for this date.{'\n'}Please add one to continue
      check-in.
    </Text>
    <TouchableOpacity
      activeOpacity={0.85}
      style={emptyStyles.cta}
      onPress={onAddPjp}>
      <Text style={emptyStyles.ctaText}>Create PJP</Text>
    </TouchableOpacity>
  </View>
);

const ConfirmCheckInModal = ({
  visible,
  loading,
  payload,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  loading: boolean;
  payload: any;
  onCancel: () => void;
  onConfirm: () => void;
}) => (
  <Modal visible={visible} transparent animationType="fade">
    <View style={modalStyles.overlay}>
      <View style={modalStyles.container}>
        <Text style={modalStyles.title}>Confirm Check-In</Text>
        <Text style={modalStyles.subtitle}>
          Please review the details before proceeding
        </Text>

        <View style={modalStyles.divider} />

        <View style={modalStyles.row}>
          <Text style={modalStyles.label}>Store</Text>
          <Text style={modalStyles.value}>{payload?.store}</Text>
        </View>
        <View style={modalStyles.row}>
          <Text style={modalStyles.label}>Location</Text>
          <Text style={modalStyles.locationText}>
            {payload?.current_location}
          </Text>
        </View>

        <View style={modalStyles.divider} />

        <View style={modalStyles.actions}>
          <TouchableOpacity style={modalStyles.cancelBtn} onPress={onCancel}>
            <Text style={modalStyles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={modalStyles.confirmBtn}
            onPress={onConfirm}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={modalStyles.confirmText}>Confirm</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  </Modal>
);

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.lightBg,
  },
  selectorPad: {
    padding: 20,
    paddingBottom: 0,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  footer: {
    padding: 20,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.darkButton,
    borderRadius: 12,
    padding: 16,
    gap: 5,
  },
  disabledBtn: {
    opacity: 0.7,
  },
  submitText: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
});

const emptyStyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    backgroundColor: Colors.lightBg,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 6,
    textAlign: 'center',
  },
  date: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
    marginBottom: 14,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: '#4B5563',
    marginBottom: 26,
    textAlign: 'center',
    lineHeight: 20,
  },
  cta: {
    backgroundColor: Colors.darkButton,
    paddingVertical: 15,
    paddingHorizontal: 36,
    borderRadius: 16,
    elevation: 3,
  },
  ctaText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.3,
  },
});

const modalStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: '88%',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 14,
  },
  row: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  value: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },
  locationText: {
    fontSize: 14,
    color: '#374151',
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    marginRight: 10,
    alignItems: 'center',
  },
  cancelText: {
    color: '#374151',
    fontWeight: '600',
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#16A34A',
    alignItems: 'center',
  },
  confirmText: {
    color: Colors.white,
    fontWeight: '700',
  },
});
