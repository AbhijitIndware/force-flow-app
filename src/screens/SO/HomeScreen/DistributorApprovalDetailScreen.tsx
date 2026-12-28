import React, {useEffect, useState} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import moment from 'moment';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import PageHeader from '../../../components/ui/PageHeader';
import {
  InfoRow,
  Section,
} from '../../../components/SO/Partner/Store/StoreDetailComponent';
import {SoAppStackParamList} from '../../../types/Navigation';
import {
  useApproveDistributorMutation,
  useGetDistributorsToApproveQuery,
  useRejectDistributorMutation,
} from '../../../features/base/base-api';
import {
  DistributorCorrection,
  DistributorForApproval,
} from '../../../types/baseType';
import {distributorApprovalKind} from './DistributorsToApproveScreen';
import {
  getSafeServerMessage,
  getUserFacingError,
} from '../../../utils/errorMessage';
import {Colors} from '../../../utils/colors';
import {flexCol} from '../../../utils/styles';
import {Fonts} from '../../../constants';

type Props = {
  navigation: NativeStackNavigationProp<
    SoAppStackParamList,
    'DistributorApprovalDetailScreen'
  >;
  route: {params: SoAppStackParamList['DistributorApprovalDetailScreen']};
};

// The server refuses a shorter reason; the sender reads it to correct.
const MIN_REASON = 5;

/**
 * The fields the RSM can correct here before approving (the server takes
 * these, plus zone, state and city, which come from fixed lists: a wrong one
 * is sent back with a reason).
 */
const EDITABLE: {
  key: keyof DistributorCorrection;
  label: string;
  keyboard?: 'phone-pad' | 'email-address' | 'number-pad';
  caps?: 'characters' | 'words' | 'none';
  max?: number;
  multiline?: boolean;
}[] = [
  {key: 'distributor_name', label: 'Name', caps: 'words'},
  {key: 'contact_person', label: 'Contact Person', caps: 'words'},
  {key: 'mobile', label: 'Mobile', keyboard: 'phone-pad', max: 10},
  {key: 'email', label: 'Email', keyboard: 'email-address', caps: 'none'},
  {key: 'gst_no', label: 'GST No.', caps: 'characters', max: 15},
  {key: 'pin_code', label: 'PIN Code', keyboard: 'number-pad', max: 6},
  {key: 'address', label: 'Address', multiline: true},
];

const valuesOf = (d: DistributorForApproval): DistributorCorrection => {
  const out: DistributorCorrection = {};
  EDITABLE.forEach(({key}) => {
    out[key] = (d[key] as string | undefined) ?? '';
  });
  return out;
};

/** Only what the RSM changed, trimmed (GST in capitals). */
const changedFields = (
  original: DistributorCorrection,
  edited: DistributorCorrection,
): DistributorCorrection | undefined => {
  const out: DistributorCorrection = {};
  EDITABLE.forEach(({key}) => {
    let v = (edited[key] ?? '').trim();
    if (key === 'gst_no') {
      v = v.toUpperCase();
    }
    if (v !== (original[key] ?? '').trim()) {
      out[key] = v;
    }
  });
  return Object.keys(out).length ? out : undefined;
};

/** A quick check before sending; the server checks again. GST is left to the
 *  server, so its own message ("GST No must be 15 characters like ...") shows. */
const problemIn = (data?: DistributorCorrection): string | undefined => {
  if (!data) {
    return undefined;
  }
  if (data.distributor_name !== undefined && !data.distributor_name) {
    return 'Name cannot be empty.';
  }
  if (data.mobile !== undefined && data.mobile && !/^\d{10}$/.test(data.mobile)) {
    return 'Mobile must be 10 digits.';
  }
  if (data.pin_code !== undefined && data.pin_code && !/^\d{6}$/.test(data.pin_code)) {
    return 'PIN Code must be 6 digits.';
  }
  if (
    data.email !== undefined &&
    data.email &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
  ) {
    return 'Email is not valid.';
  }
  return undefined;
};

/**
 * RSM: one new or edited distributor (7.5.0), to check, correct, then approve
 * or reject. Opened from the list (with the distributor) or a notification
 * (its ID only: looked up in the list, which also has changes_to_check).
 */
const DistributorApprovalDetailScreen = ({navigation, route}: Props) => {
  const given = route.params?.distributor;
  const distributorId = given?.name ?? route.params?.distributorId ?? '';
  const {data, isFetching, isError, refetch} = useGetDistributorsToApproveQuery(
    {page: 1, page_size: 20, search: distributorId},
    {skip: !!given || !distributorId, refetchOnMountOrArgChange: true},
  );
  const found = data?.message?.distributors?.find(d => d.name === distributorId);
  const distributor = given ?? found;
  // From a notification, no longer waiting (already approved or rejected):
  // open its details instead.
  const decided = !given && !isFetching && !isError && !!data && !found;

  useEffect(() => {
    if (decided && distributorId) {
      navigation.replace('DistributorDetailScreen', {distributorId});
    }
  }, [decided, distributorId, navigation]);

  if (!distributor) {
    return (
      <SafeAreaView style={[flexCol, styles.container]}>
        <PageHeader
          title="Check distributor"
          navigation={() => navigation.goBack()}
        />
        {isError ? (
          <View style={styles.gone}>
            <Ionicons name="cloud-offline-outline" size={36} color="#64748B" />
            <Text style={styles.goneTitle}>Could not load the distributor</Text>
            <Text style={styles.goneSub}>
              Check your connection and try again.
            </Text>
            <TouchableOpacity style={styles.goneBtn} onPress={refetch}>
              <Text style={styles.goneBtnText}>Try again</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <ActivityIndicator style={styles.loading} size="large" />
        )}
      </SafeAreaView>
    );
  }
  return (
    <DistributorApprovalDetail navigation={navigation} distributor={distributor} />
  );
};

const DistributorApprovalDetail = ({
  navigation,
  distributor: d,
}: {
  navigation: Props['navigation'];
  distributor: DistributorForApproval;
}) => {
  const edited = d.approval_status === 'Edited';
  const kind = distributorApprovalKind(d);
  const [approve, {isLoading: approving}] = useApproveDistributorMutation();
  const [reject, {isLoading: rejecting}] = useRejectDistributorMutation();
  const [sheet, setSheet] = useState<'approve' | 'reject' | null>(null);
  const [reason, setReason] = useState('');
  const [editing, setEditing] = useState(false);
  const [original] = useState(() => valuesOf(d));
  const [values, setValues] = useState<DistributorCorrection>(() => valuesOf(d));

  const busy = approving || rejecting;
  const reasonShort = reason.trim().length < MIN_REASON;
  const corrections = changedFields(original, values);
  const name = (corrections?.distributor_name ?? d.distributor_name) || d.name;

  const closeSheet = () => {
    if (!busy) {
      setSheet(null);
    }
  };

  // Shows the server's answer as it is; on success back to the list.
  const finish = (res: any, fallbackOk: string, fallbackFail: string) => {
    const ok = res?.message?.status === 'success';
    Toast.show({
      type: ok ? 'success' : 'error',
      text1:
        getSafeServerMessage(res?.message?.message) ??
        (ok ? fallbackOk : fallbackFail),
      position: 'top',
    });
    if (ok) {
      setSheet(null);
      navigation.goBack();
    }
  };

  const openApprove = () => {
    const problem = problemIn(corrections);
    if (problem) {
      setEditing(true);
      Toast.show({type: 'error', text1: problem, position: 'top'});
      return;
    }
    setSheet('approve');
  };

  const confirmApprove = async () => {
    try {
      const res = await approve({
        distributor: d.name,
        ...(corrections ? {data: corrections} : {}),
      }).unwrap();
      finish(res, `${name} is approved.`, 'Distributor not approved.');
      if (res?.message?.status !== 'success' && corrections) {
        setSheet(null);
        setEditing(true);
      }
    } catch (err: any) {
      // A refused correction (e.g. GST format): the server's own message,
      // and back to the fields so the RSM can fix it.
      Toast.show({
        type: 'error',
        text1: getUserFacingError(err, 'Distributor not approved. Please try again.'),
        text2: corrections ? 'Correct it and approve again.' : undefined,
        position: 'top',
        visibilityTime: 6000,
      });
      if (corrections) {
        setSheet(null);
        setEditing(true);
      }
    }
  };

  const confirmReject = async () => {
    if (reasonShort) {
      return;
    }
    try {
      const res = await reject({distributor: d.name, reason: reason.trim()}).unwrap();
      finish(res, `${d.distributor_name} is sent back.`, 'Distributor not rejected.');
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Distributor not rejected',
        text2: getUserFacingError(err, 'Something went wrong. Please try again.'),
        position: 'top',
      });
    }
  };

  const by =
    d.sent_by_name ||
    [d.employee_name, d.employee_designation].filter(Boolean).join(' · ');
  const changes = d.changes_to_check?.trim();
  const created = d.creation
    ? moment(d.creation.replace(' ', 'T')).format('DD MMM YYYY, hh:mm A')
    : undefined;
  const sender = d.sent_by_name || d.employee_name || 'the person who sent it';

  return (
    <SafeAreaView style={[flexCol, styles.container]}>
      <PageHeader
        title={edited ? 'Check distributor change' : 'Check new distributor'}
        navigation={() => navigation.goBack()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          {/* Edited: who changed what, first. */}
          {changes ? (
            <View style={styles.changes}>
              <View style={styles.changesHeader}>
                <Ionicons name="git-compare-outline" size={16} color="#1D4ED8" />
                <Text style={styles.changesTitle}>Changes to check</Text>
              </View>
              <Text style={styles.changesText}>{changes}</Text>
            </View>
          ) : null}

          <View style={styles.headerCard}>
            <Text style={styles.title}>{d.distributor_name}</Text>
            <Text style={styles.code}>
              {[d.name, d.distributor_group].filter(Boolean).join(' · ')}
            </Text>
            <View style={[styles.pendingBadge, {backgroundColor: kind.bg}]}>
              <Ionicons
                name={edited ? 'create-outline' : 'time-outline'}
                size={12}
                color={kind.fg}
              />
              <Text style={[styles.pendingText, {color: kind.fg}]}>
                {edited
                  ? 'Edited - please check'
                  : 'New distributor - waiting for your approval'}
              </Text>
            </View>
            {!!by && (
              <Text style={styles.by}>
                Sent by {by}
                {created ? `\n${created}` : ''}
              </Text>
            )}
          </View>

          {editing ? (
            <Section title="Correct the details" icon="edit">
              {EDITABLE.map(f => (
                <View key={f.key} style={styles.field}>
                  <Text style={styles.inputLabel}>{f.label}</Text>
                  <TextInput
                    style={[styles.input, f.multiline && styles.inputMulti]}
                    value={values[f.key] ?? ''}
                    onChangeText={text =>
                      setValues(v => ({...v, [f.key]: text}))
                    }
                    keyboardType={f.keyboard ?? 'default'}
                    autoCapitalize={f.caps ?? 'sentences'}
                    maxLength={f.max}
                    multiline={f.multiline}
                    editable={!busy}
                  />
                  {corrections?.[f.key] !== undefined ? (
                    <Text style={styles.was}>
                      Was: {original[f.key] || '—'}
                    </Text>
                  ) : null}
                </View>
              ))}
              <Text style={styles.note}>
                Zone, state and city can't be changed here. If one is wrong,
                reject it with the reason.
              </Text>
            </Section>
          ) : (
            <Section title="Basic Info" icon="business">
              <InfoRow label="Name" value={values.distributor_name || undefined} />
              <InfoRow label="Group" value={d.distributor_group} />
              <InfoRow label="Contact Person" value={values.contact_person || undefined} />
              <InfoRow label="Mobile" value={values.mobile || undefined} />
              <InfoRow label="Email" value={values.email || undefined} />
              <InfoRow label="GST No." value={values.gst_no || undefined} />
            </Section>
          )}

          <Section title="Location" icon="location-on">
            <InfoRow label="Zone" value={d.zone} />
            <InfoRow label="State" value={d.state} />
            <InfoRow label="City" value={d.city} />
            {editing ? null : (
              <>
                <InfoRow label="PIN Code" value={values.pin_code || undefined} />
                <InfoRow label="Address" value={values.address || undefined} lines={0} />
              </>
            )}
          </Section>

          {corrections && !editing ? (
            <Text style={styles.corrected}>
              Your corrections are sent with the approval.
            </Text>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Actions: as on the store screen */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.btn, styles.rejectBtn]}
          disabled={busy}
          onPress={() => {
            setReason('');
            setSheet('reject');
          }}>
          <Ionicons name="close" size={16} color="#DC2626" />
          <Text style={[styles.btnText, styles.rejectText]}>Reject</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.editBtn]}
          disabled={busy}
          onPress={() => setEditing(e => !e)}>
          <Ionicons
            name={editing ? 'checkmark-done-outline' : 'create-outline'}
            size={16}
            color={Colors.darkButton}
          />
          <Text style={[styles.btnText, styles.editText]}>
            {editing ? 'Done' : 'Edit details'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.approveBtn]}
          disabled={busy}
          onPress={openApprove}>
          <Ionicons name="checkmark" size={16} color={Colors.white} />
          <Text style={[styles.btnText, styles.approveText]}>Approve</Text>
        </TouchableOpacity>
      </View>

      {/* Approve / Reject sheet */}
      <Modal
        visible={!!sheet}
        transparent
        animationType="slide"
        onRequestClose={closeSheet}>
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity style={styles.flex} activeOpacity={1} onPress={closeSheet} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>
              {sheet === 'approve'
                ? edited
                  ? 'Accept this change?'
                  : 'Approve this distributor?'
                : edited
                ? 'Reject this change?'
                : 'Reject this distributor?'}
            </Text>
            <Text style={styles.sheetSub}>
              {sheet === 'approve'
                ? `${
                    edited ? `The change to ${name} is accepted.` : `${name} can be used for stores right away.`
                  }${
                    corrections
                      ? ` Your corrections (${Object.keys(corrections).length}) are saved with it.`
                      : ' To correct a detail first, use Edit details.'
                  }`
                : `${d.distributor_name} goes back to ${sender}, who sees your reason and can correct it. Until then no store can be put under it.`}
            </Text>

            {sheet === 'reject' && (
              <>
                <Text style={styles.inputLabel}>
                  Reason <Text style={styles.required}>*</Text>
                </Text>
                <TextInput
                  style={[styles.input, styles.inputMulti]}
                  placeholder="What should be corrected?"
                  placeholderTextColor="#94A3B8"
                  value={reason}
                  onChangeText={setReason}
                  multiline
                  autoFocus
                />
                {reason.length > 0 && reasonShort && (
                  <Text style={styles.hint}>
                    Write at least {MIN_REASON} letters.
                  </Text>
                )}
              </>
            )}

            <View style={styles.sheetActions}>
              <TouchableOpacity
                style={[styles.sheetBtn, styles.sheetCancel]}
                onPress={closeSheet}
                disabled={busy}>
                <Text style={styles.sheetCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.sheetBtn,
                  sheet === 'approve' ? styles.approveBtn : styles.rejectSolid,
                  (busy || (sheet === 'reject' && reasonShort)) && styles.dim,
                ]}
                onPress={sheet === 'approve' ? confirmApprove : confirmReject}
                disabled={busy || (sheet === 'reject' && reasonShort)}>
                {busy ? (
                  <ActivityIndicator size="small" color={Colors.white} />
                ) : (
                  <Text style={styles.sheetConfirmText}>
                    {sheet === 'approve' ? 'Approve' : 'Reject'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
};

export default DistributorApprovalDetailScreen;

const styles = StyleSheet.create({
  flex: {flex: 1},
  container: {flex: 1, backgroundColor: Colors.lightBg},
  loading: {marginTop: 60},
  gone: {alignItems: 'center', paddingTop: 80, paddingHorizontal: 30},
  goneTitle: {fontFamily: Fonts.semiBold, fontSize: 15, color: '#0F172A', marginTop: 12},
  goneSub: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
  goneBtn: {
    marginTop: 18,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: Colors.white,
  },
  goneBtnText: {fontFamily: Fonts.semiBold, fontSize: 13, color: Colors.darkButton},
  changes: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  changesHeader: {flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6},
  changesTitle: {fontFamily: Fonts.semiBold, fontSize: 13, color: '#1D4ED8'},
  changesText: {fontFamily: Fonts.regular, fontSize: 13, lineHeight: 19, color: '#1E3A8A'},
  scroll: {padding: 16, paddingBottom: 100},
  headerCard: {
    backgroundColor: Colors.white,
    padding: 16,
    borderRadius: 12,
    marginBottom: 14,
    elevation: 2,
  },
  title: {fontSize: 18, fontFamily: Fonts.semiBold, color: '#0F172A'},
  code: {fontSize: 11, fontFamily: Fonts.regular, color: '#94A3B8', marginBottom: 8},
  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  pendingText: {fontFamily: Fonts.medium, fontSize: 11},
  by: {fontFamily: Fonts.regular, fontSize: 12, color: '#64748B', marginTop: 10, lineHeight: 18},
  field: {marginBottom: 10},
  inputLabel: {fontFamily: Fonts.medium, fontSize: 13, color: '#0F172A', marginTop: 6, marginBottom: 6},
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: Colors.white,
  },
  inputMulti: {minHeight: 80, textAlignVertical: 'top'},
  was: {fontFamily: Fonts.regular, fontSize: 11, color: '#1D4ED8', marginTop: 3},
  note: {fontFamily: Fonts.regular, fontSize: 11, color: '#64748B', marginTop: 4},
  corrected: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#1D4ED8',
    textAlign: 'center',
    marginTop: 4,
  },
  required: {color: '#DC2626'},
  actions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 14,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 12,
    borderRadius: 10,
  },
  rejectBtn: {borderWidth: 1, borderColor: '#FCA5A5', backgroundColor: '#FEF2F2'},
  editBtn: {borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: Colors.white},
  approveBtn: {backgroundColor: '#16A34A'},
  rejectSolid: {backgroundColor: '#DC2626'},
  dim: {opacity: 0.55},
  btnText: {fontFamily: Fonts.semiBold, fontSize: 13},
  rejectText: {color: '#DC2626'},
  editText: {color: Colors.darkButton},
  approveText: {color: Colors.white},
  overlay: {flex: 1, backgroundColor: 'rgba(15,23,42,0.45)'},
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 28,
  },
  sheetTitle: {fontFamily: Fonts.semiBold, fontSize: 16, color: '#0F172A'},
  sheetSub: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: '#475569',
    marginTop: 6,
    lineHeight: 19,
  },
  hint: {fontFamily: Fonts.regular, fontSize: 11, color: '#DC2626', marginTop: 4},
  sheetActions: {flexDirection: 'row', gap: 10, marginTop: 20},
  sheetBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 10,
  },
  sheetCancel: {backgroundColor: '#F1F5F9'},
  sheetCancelText: {fontFamily: Fonts.semiBold, fontSize: 14, color: '#334155'},
  sheetConfirmText: {fontFamily: Fonts.semiBold, fontSize: 14, color: Colors.white},
});
