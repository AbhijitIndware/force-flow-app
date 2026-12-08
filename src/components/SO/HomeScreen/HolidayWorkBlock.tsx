import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import { useAppDispatch } from '../../../store/hook';
import moment from 'moment';
import { Colors } from '../../../utils/colors';
import { Fonts } from '../../../constants';
import { Size } from '../../../utils/fontSize';
import {
  baseApi,
  useCancelHolidayWorkMutation,
  useGetHolidayWorkStatusQuery,
  useRequestHolidayWorkMutation,
} from '../../../features/base/base-api';
import {
  getSafeServerMessage,
  getUserFacingError,
  isServerSuccess,
} from '../../../utils/errorMessage';

/**
 * Why today's day-off status couldn't be read, or null. The call can fail
 * (HTTP error) or answer `success: false` without data; either way the app
 * must not quietly treat the day as a working day.
 */
export const getHolidayWorkStatusError = (query: {
  data?: { message?: { success?: boolean; message?: string; data?: unknown } };
  isError?: boolean;
  error?: unknown;
}): string | null => {
  if (query.data?.message?.data) return null; // have a status (maybe stale)
  if (query.isError) {
    return getUserFacingError(query.error, "Couldn't check today's day off");
  }
  if (query.data?.message?.success === false) {
    return (
      getSafeServerMessage(query.data.message.message) ??
      "Couldn't check today's day off"
    );
  }
  return null;
};


// ─── Reason popup (shared by the Home block and the days-off list) ─────────

type RequestModalProps = {
  visible: boolean;
  date?: string;
  dayOff?: string | null;
  onClose: () => void;
};

export const HolidayWorkRequestModal: React.FC<RequestModalProps> = ({
  visible,
  date,
  dayOff,
  onClose,
}) => {
  const [requestWork, { isLoading }] = useRequestHolidayWorkMutation();
  const [reason, setReason] = useState('');

  const close = () => {
    if (isLoading) return;
    setReason('');
    onClose();
  };

  const submit = async () => {
    const trimmed = reason.trim();
    if (!date || !trimmed) {
      Toast.show({ type: 'error', text1: 'Please enter a reason' });
      return;
    }
    try {
      const res = await requestWork({ date, reason: trimmed }).unwrap();
      const ok = isServerSuccess(res);
      Toast.show({
        type: ok ? 'success' : 'error',
        text1:
          getSafeServerMessage(res?.message?.message) ??
          (ok ? 'Request sent to your manager' : 'Could not send the request'),
      });
      if (ok) {
        setReason('');
        onClose();
      }
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: getUserFacingError(err, 'Could not send the request'),
      });
    }
  };

  const isToday = !!date && moment(date).isSame(moment(), 'day');

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.modalContent}>
          <Text style={styles.modalTitle}>
            {isToday ? 'Ask to work today' : 'Ask to work on a day off'}
          </Text>
          <Text style={styles.modalSubtitle}>
            {date ? moment(date).format('ddd, DD MMM YYYY') : ''}
            {dayOff ? ` · ${dayOff}` : ''}
            {'\n'}Your manager must approve before you can start your PJP.
          </Text>
          <Text style={styles.label}>
            Reason <Text style={{ color: Colors.danger }}>*</Text>
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Why do you need to work on this day?"
            placeholderTextColor="#94a3b8"
            value={reason}
            onChangeText={setReason}
            multiline
          />
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.modalBtn, styles.cancelBtn]}
              onPress={close}
              disabled={isLoading}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.modalBtn,
                styles.sendBtn,
                (!reason.trim() || isLoading) && { opacity: 0.6 },
              ]}
              onPress={submit}
              disabled={!reason.trim() || isLoading}>
              {isLoading ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : (
                <Text style={styles.sendText}>Send request</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ─── Cancel a Pending request (shared) ─────────────────────────────────────

export const useCancelHolidayWorkRequest = () => {
  const [cancel, { isLoading }] = useCancelHolidayWorkMutation();
  const cancelRequest = async (requestId?: string) => {
    if (!requestId) return;
    try {
      const res = await cancel({ request_id: requestId }).unwrap();
      const ok = isServerSuccess(res);
      Toast.show({
        type: ok ? 'success' : 'error',
        text1:
          getSafeServerMessage(res?.message?.message) ??
          (ok ? 'Request cancelled' : 'Could not cancel the request'),
      });
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: getUserFacingError(err, 'Could not cancel the request'),
      });
    }
  };
  return { cancelRequest, isCancelling: isLoading };
};

// ─── Home header block ─────────────────────────────────────────────────────

type BlockProps = {
  navigation: any;
  /** get_pjp_next_action's day_off_hold: why Create / Start PJP is held */
  holdMessage?: string | null;
};

/**
 * Shown on the home header when today is a Sunday or a holiday. When the
 * manager's approval is needed, lets the employee ask to work today and shows
 * where the request stands.
 */
export const HolidayWorkBlock: React.FC<BlockProps> = ({
  navigation,
  holdMessage,
}) => {
  const dispatch = useAppDispatch();
  const statusQuery = useGetHolidayWorkStatusQuery(undefined, {
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });
  const { data, refetch, isFetching } = statusQuery;
  const { cancelRequest, isCancelling } = useCancelHolidayWorkRequest();
  const [modalVisible, setModalVisible] = useState(false);

  const status = data?.message?.data;
  const requestStatus = status?.request?.status;

  // Approved (e.g. seen on refocus): reload get_pjp_next_action once so
  // Create / Start PJP come back without a manual refresh.
  const reloadedForApproval = useRef(false);
  useEffect(() => {
    if (requestStatus === 'Approved' && !reloadedForApproval.current) {
      reloadedForApproval.current = true;
      dispatch(baseApi.util.invalidateTags(['PJP']));
    }
  }, [requestStatus, dispatch]);

  const loadError = getHolidayWorkStatusError(statusQuery);
  if (loadError) {
    return (
      <View style={styles.block}>
        <View style={styles.titleRow}>
          <Ionicons name="alert-circle" size={16} color={Colors.orange} />
          <Text style={styles.titleText}>Couldn't check today's day off</Text>
        </View>
        <Text style={styles.infoText}>{loadError}</Text>
        <TouchableOpacity
          style={[styles.secondaryButton, isFetching && { opacity: 0.6 }]}
          disabled={isFetching}
          onPress={() => refetch()}>
          {isFetching ? (
            <ActivityIndicator size="small" color={Colors.orange} />
          ) : (
            <Text style={styles.secondaryButtonText}>Try again</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  }
  if (!status?.is_day_off) return null;

  const request = status.request;
  const dayOffText = status.day_off || 'Day off';

  let body: React.ReactNode = null;
  if (status.approval_needed) {
    if (requestStatus === 'Pending') {
      body = (
        <>
          <Text style={styles.infoText}>
            {holdMessage ||
              `Waiting for your manager${
                request?.manager_name ? ` (${request.manager_name})` : ''
              } to approve working today`}
          </Text>
          <TouchableOpacity
            style={[styles.secondaryButton, isCancelling && { opacity: 0.6 }]}
            disabled={isCancelling}
            onPress={() => cancelRequest(request?.name)}>
            {isCancelling ? (
              <ActivityIndicator size="small" color={Colors.orange} />
            ) : (
              <Text style={styles.secondaryButtonText}>Cancel request</Text>
            )}
          </TouchableOpacity>
        </>
      );
    } else if (requestStatus === 'Approved' || status.can_start) {
      body = (
        <Text style={styles.infoText}>
          Approved, you can start your PJP
        </Text>
      );
    } else {
      body = (
        <>
          {requestStatus === 'Rejected' ? (
            <>
              <Text style={styles.infoText}>
                {holdMessage || 'Your manager rejected working today'}
              </Text>
              {!!request?.manager_remarks && (
                <Text style={styles.remarksText}>
                  {request.manager_remarks}
                </Text>
              )}
            </>
          ) : (
            <Text style={styles.infoText}>
              {holdMessage ||
                "You need your manager's approval to start your PJP today."}
            </Text>
          )}
          {status.approval_needed && status.can_request && (
            <TouchableOpacity
              style={styles.requestButton}
              onPress={() => setModalVisible(true)}>
              <Text style={styles.requestButtonText}>
                {requestStatus === 'Rejected' ? 'Ask again' : 'Ask to work today'}
              </Text>
              <Ionicons
                name="chevron-forward-circle-sharp"
                size={22}
                color={Colors.white}
              />
            </TouchableOpacity>
          )}
        </>
      );
    }
  }

  return (
    <View style={styles.block}>
      <View style={styles.titleRow}>
        <Ionicons name="sunny" size={16} color={Colors.orange} />
        <Text style={styles.titleText}>Today is a day off · {dayOffText}</Text>
      </View>
      {body}
      <TouchableOpacity
        style={styles.linkRow}
        onPress={() => navigation.navigate('HolidayWorkScreen')}>
        <Text style={styles.linkText}>Upcoming Sundays & holidays</Text>
        <Ionicons name="chevron-forward" size={14} color={Colors.orange} />
      </TouchableOpacity>

      <HolidayWorkRequestModal
        visible={modalVisible}
        date={status.date}
        dayOff={status.day_off}
        onClose={() => setModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  // White card so it stands apart from the dark PJP buttons below it
  block: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 12,
    marginTop: 4,
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  titleText: {
    color: Colors.orange,
    fontSize: 13,
    fontFamily: Fonts.medium,
  },
  infoText: {
    color: '#334155',
    fontSize: 13,
    fontFamily: Fonts.medium,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 12,
  },
  remarksText: {
    color: '#B91C1C',
    fontSize: 12,
    fontFamily: Fonts.regular,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 12,
  },
  requestButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.orange,
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 10,
    gap: 5,
    marginTop: 10,
  },
  requestButtonText: {
    fontFamily: Fonts.medium,
    fontSize: Size.xs,
    color: Colors.white,
    lineHeight: 18,
  },
  secondaryButton: {
    alignSelf: 'center',
    borderWidth: 1,
    borderColor: Colors.orange,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 10,
    minWidth: 130,
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontFamily: Fonts.medium,
    fontSize: Size.xxs,
    color: Colors.orange,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
  },
  linkText: {
    color: Colors.orange,
    fontSize: 12,
    fontFamily: Fonts.medium,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  modalContent: {
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 20,
    width: '100%',
  },
  modalTitle: {
    fontSize: Size.md,
    fontFamily: Fonts.semiBold,
    color: Colors.darkButton,
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: Size.xxs,
    fontFamily: Fonts.regular,
    color: '#64748b',
    marginBottom: 14,
    lineHeight: 18,
  },
  label: {
    fontSize: Size.xxs,
    fontFamily: Fonts.medium,
    color: Colors.darkButton,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 12,
    fontSize: Size.xxs,
    fontFamily: Fonts.regular,
    color: Colors.darkButton,
    minHeight: 80,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  actions: { flexDirection: 'row', gap: 10 },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtn: { backgroundColor: '#f1f5f9' },
  cancelText: {
    fontSize: Size.xxs,
    fontFamily: Fonts.semiBold,
    color: '#475569',
  },
  sendBtn: { backgroundColor: Colors.darkButton },
  sendText: {
    color: Colors.white,
    fontSize: Size.xxs,
    fontFamily: Fonts.semiBold,
  },
});
