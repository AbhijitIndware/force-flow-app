import React, {useState} from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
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
import {WebView} from 'react-native-webview';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import PageHeader from '../../../components/ui/PageHeader';
import {
  InfoRow,
  Section,
} from '../../../components/SO/Partner/Store/StoreDetailComponent';
import {SoAppStackParamList} from '../../../types/Navigation';
import {
  useApproveStoreMutation,
  useRejectStoreMutation,
} from '../../../features/base/base-api';
import {imageBaseUrl} from '../../../features/apiBaseUrl';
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
    'StoreApprovalDetailScreen'
  >;
  route: {params: {store: SoAppStackParamList['StoreApprovalDetailScreen']['store']}};
};

// The server refuses a shorter reason; the creator reads it to correct.
const MIN_REASON = 5;

const parseLatLng = (value?: string) => {
  const [lat, lng] = (value ?? '').split(',').map(v => parseFloat(v.trim()));
  return Number.isFinite(lat) && Number.isFinite(lng) ? {lat, lng} : null;
};

// OpenStreetMap's embeddable page, with a marker on the store.
const mapEmbedUrl = ({lat, lng}: {lat: number; lng: number}) => {
  const d = 0.004;
  const bbox = [lng - d, lat - d, lng + d, lat + d].join(',');
  return `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lng}`;
};

const openInMaps = ({lat, lng}: {lat: number; lng: number}, label: string) => {
  const name = encodeURIComponent(label || 'Store');
  const url = Platform.select({
    ios: `maps://?q=${name}&ll=${lat},${lng}`,
    default: `geo:${lat},${lng}?q=${lat},${lng}(${name})`,
  });
  Linking.openURL(url).catch(() =>
    Linking.openURL(
      `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`,
    ),
  );
};

const timeText = (t?: string) =>
  t ? moment(t, 'HH:mm:ss').format('hh:mm A') : undefined;

/** RSM: one new store, to check, correct, then approve or reject. */
const StoreApprovalDetailScreen = ({navigation, route}: Props) => {
  const store = route.params.store;
  const [approveStore, {isLoading: approving}] = useApproveStoreMutation();
  const [rejectStore, {isLoading: rejecting}] = useRejectStoreMutation();
  const [sheet, setSheet] = useState<'approve' | 'reject' | null>(null);
  const [reason, setReason] = useState('');
  const [showPhoto, setShowPhoto] = useState(false);

  const busy = approving || rejecting;
  const location = parseLatLng(store.map_location);
  const reasonShort = reason.trim().length < MIN_REASON;

  const closeSheet = () => {
    if (busy) return;
    setSheet(null);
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

  const confirmApprove = async () => {
    try {
      const res = await approveStore({store: store.name}).unwrap();
      finish(res, `${store.store_name} is approved.`, 'Store not approved.');
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Store not approved',
        text2: getUserFacingError(err, 'Something went wrong. Please try again.'),
        position: 'top',
      });
    }
  };

  const confirmReject = async () => {
    if (reasonShort) return;
    try {
      const res = await rejectStore({
        store: store.name,
        reason: reason.trim(),
      }).unwrap();
      finish(res, `${store.store_name} is sent back.`, 'Store not rejected.');
    } catch (err: any) {
      Toast.show({
        type: 'error',
        text1: 'Store not rejected',
        text2: getUserFacingError(err, 'Something went wrong. Please try again.'),
        position: 'top',
      });
    }
  };

  const by = [store.created_by_employee_name, store.created_by_employee_designation]
    .filter(Boolean)
    .join(' · ');
  const created = store.creation
    ? moment(store.creation.replace(' ', 'T')).format('DD MMM YYYY, hh:mm A')
    : undefined;

  return (
    <SafeAreaView style={[flexCol, styles.container]}>
      <PageHeader
        title="Check new store"
        navigation={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Photo */}
        {store.store_image ? (
          <TouchableOpacity activeOpacity={0.85} onPress={() => setShowPhoto(true)}>
            <Image
              source={{uri: imageBaseUrl + store.store_image}}
              style={styles.hero}
              resizeMode="cover"
            />
          </TouchableOpacity>
        ) : null}

        {/* Name and who sent it */}
        <View style={styles.headerCard}>
          <Text style={styles.storeName}>{store.store_name}</Text>
          <Text style={styles.code}>{store.name}</Text>
          <View style={styles.pendingBadge}>
            <Ionicons name="time-outline" size={12} color="#B45309" />
            <Text style={styles.pendingText}>Waiting for your approval</Text>
          </View>
          {!!by && (
            <Text style={styles.by}>
              Created by {by}
              {created ? `\n${created}` : ''}
            </Text>
          )}
        </View>

        {/* Map */}
        <Section title="Location" icon="location-on">
          {location ? (
            <>
              <View style={styles.mapBox}>
                <WebView
                  source={{uri: mapEmbedUrl(location)}}
                  style={{flex: 1}}
                  scrollEnabled={false}
                  startInLoadingState
                  renderLoading={() => (
                    <ActivityIndicator style={StyleSheet.absoluteFill} />
                  )}
                />
              </View>
              <TouchableOpacity
                style={styles.mapLink}
                onPress={() => openInMaps(location, store.store_name)}>
                <Ionicons name="navigate-outline" size={14} color={Colors.primary} />
                <Text style={styles.mapLinkText}>Open in Maps</Text>
              </TouchableOpacity>
            </>
          ) : null}
          <InfoRow label="Map location" value={store.map_location} />
          <InfoRow label="Address" value={store.address} lines={0} />
          <InfoRow label="City" value={store.city} />
          <InfoRow label="PIN Code" value={store.pin_code} />
          <InfoRow label="State" value={store.state} />
          <InfoRow label="Zone" value={store.zone} />
        </Section>

        <Section title="Basic Info" icon="store">
          <InfoRow label="Owner Name" value={store.store_owner_name} />
          <InfoRow label="Type" value={store.store_type} />
          <InfoRow label="Category" value={store.store_category} />
          <InfoRow
            label="Timings"
            value={
              store.start_time || store.end_time
                ? `${timeText(store.start_time) ?? '—'} – ${
                    timeText(store.end_time) ?? '—'
                  }`
                : undefined
            }
          />
          <InfoRow label="Weekly Off" value={store.weekly_off || undefined} />
        </Section>

        <Section title="Compliance" icon="verified">
          <InfoRow label="GST" value={store.gst_no || undefined} />
          <InfoRow label="PAN" value={store.pan_no || undefined} />
          <InfoRow
            label="Distributor"
            value={
              store.distributor
                ? [store.distributor_name, store.distributor]
                    .filter(Boolean)
                    .join(' · ')
                : undefined
            }
          />
        </Section>
      </ScrollView>

      {/* Actions */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.btn, styles.rejectBtn]}
          disabled={busy}
          onPress={() => {
            setReason('');
            setSheet('reject');
          }}>
          <Ionicons name="close" size={16} color="#DC2626" />
          <Text style={[styles.btnText, {color: '#DC2626'}]}>Reject</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.editBtn]}
          disabled={busy}
          onPress={() =>
            navigation.navigate('AddStoreScreen', {approveStore: store})
          }>
          <Ionicons name="create-outline" size={16} color={Colors.darkButton} />
          <Text style={[styles.btnText, {color: Colors.darkButton}]}>
            Edit details
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btn, styles.approveBtn]}
          disabled={busy}
          onPress={() => setSheet('approve')}>
          <Ionicons name="checkmark" size={16} color={Colors.white} />
          <Text style={[styles.btnText, {color: Colors.white}]}>Approve</Text>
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
          <TouchableOpacity style={{flex: 1}} activeOpacity={1} onPress={closeSheet} />
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>
              {sheet === 'approve' ? 'Approve this store?' : 'Reject this store?'}
            </Text>
            <Text style={styles.sheetSub}>
              {sheet === 'approve'
                ? `${store.store_name} can be used for PJPs, check-ins and orders right away. To correct a detail first, use Edit details.`
                : `${store.store_name} goes back to ${
                    store.created_by_employee_name || 'the creator'
                  }, who sees your reason and can correct it.`}
            </Text>

            {sheet === 'reject' && (
              <>
                <Text style={styles.inputLabel}>
                  Reason <Text style={{color: '#DC2626'}}>*</Text>
                </Text>
                <TextInput
                  style={styles.input}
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
                  {backgroundColor: sheet === 'approve' ? '#16A34A' : '#DC2626'},
                  (busy || (sheet === 'reject' && reasonShort)) && {opacity: 0.55},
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

      {/* Photo full screen */}
      <Modal
        visible={showPhoto}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPhoto(false)}>
        <View style={styles.photoOverlay}>
          <TouchableOpacity
            style={styles.photoClose}
            onPress={() => setShowPhoto(false)}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          {store.store_image ? (
            <Image
              source={{uri: imageBaseUrl + store.store_image}}
              style={styles.photoFull}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default StoreApprovalDetailScreen;

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: Colors.lightBg},
  scroll: {padding: 16, paddingBottom: 100},
  hero: {width: '100%', height: 190, borderRadius: 10, marginBottom: 12},
  headerCard: {
    backgroundColor: Colors.white,
    padding: 16,
    borderRadius: 12,
    marginBottom: 14,
    elevation: 2,
  },
  storeName: {fontSize: 18, fontFamily: Fonts.semiBold, color: '#0F172A'},
  code: {fontSize: 11, fontFamily: Fonts.regular, color: '#94A3B8', marginBottom: 8},
  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  pendingText: {fontFamily: Fonts.medium, fontSize: 11, color: '#B45309'},
  by: {fontFamily: Fonts.regular, fontSize: 12, color: '#64748B', marginTop: 10, lineHeight: 18},
  mapBox: {
    height: 180,
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 8,
    backgroundColor: '#F1F5F9',
  },
  mapLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginBottom: 12,
  },
  mapLinkText: {fontFamily: Fonts.medium, fontSize: 12, color: Colors.primary},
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
  btnText: {fontFamily: Fonts.semiBold, fontSize: 13},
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
  inputLabel: {fontFamily: Fonts.medium, fontSize: 13, color: '#0F172A', marginTop: 16, marginBottom: 6},
  input: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 10,
    textAlignVertical: 'top',
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: '#0F172A',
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
  photoOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoClose: {position: 'absolute', top: 50, right: 20, zIndex: 10, padding: 8},
  photoFull: {width: '100%', height: '75%'},
});
