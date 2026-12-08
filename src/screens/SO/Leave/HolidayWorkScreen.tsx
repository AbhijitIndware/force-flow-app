import React, { useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import moment from 'moment';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import PageHeader from '../../../components/ui/PageHeader';
import { Colors } from '../../../utils/colors';
import { Fonts } from '../../../constants';
import { flexCol } from '../../../utils/styles';
import { SoAppStackParamList } from '../../../types/Navigation';
import {
  useGetMyDaysOffQuery,
  useGetMyHolidayWorkRequestsQuery,
} from '../../../features/base/base-api';
import {
  HolidayWorkDayStatus,
  HolidayWorkRequest,
} from '../../../types/baseType';
import {
  HolidayWorkRequestModal,
  useCancelHolidayWorkRequest,
} from '../../../components/SO/HomeScreen/HolidayWorkBlock';

type Props = {
  navigation: NativeStackNavigationProp<SoAppStackParamList, 'HolidayWorkScreen'>;
};

const STATUS_COLORS: Record<string, { fg: string; bg: string }> = {
  Pending: { fg: '#B45309', bg: '#FEF3C7' },
  Approved: { fg: '#15803D', bg: '#DCFCE7' },
  Rejected: { fg: '#B91C1C', bg: '#FEE2E2' },
  Cancelled: { fg: '#475569', bg: '#F1F5F9' },
};
const statusColor = (s?: string) =>
  STATUS_COLORS[s ?? ''] ?? STATUS_COLORS.Pending;

const StatusPill = ({ status }: { status?: string }) => {
  if (!status) return null;
  const c = statusColor(status);
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      <Text style={[styles.pillText, { color: c.fg }]}>{status}</Text>
    </View>
  );
};

/** Coming Sundays / holidays: ask ahead for the manager's approval to work. */
const HolidayWorkScreen = ({ navigation }: Props) => {
  const {
    data: daysData,
    isLoading,
    isFetching,
    refetch,
  } = useGetMyDaysOffQuery({ days: 45 });
  const {
    data: requestsData,
    isFetching: isFetchingRequests,
    refetch: refetchRequests,
  } = useGetMyHolidayWorkRequestsQuery({ days: 60 });
  const { cancelRequest, isCancelling } = useCancelHolidayWorkRequest();
  const [asking, setAsking] = useState<HolidayWorkDayStatus | null>(null);

  const days = daysData?.message?.data ?? [];
  const requests = requestsData?.message?.data ?? [];

  const onRefresh = () => {
    refetch();
    refetchRequests();
  };

  const renderDay = (day: HolidayWorkDayStatus) => {
    const request = day.request;
    const isToday = moment(day.date).isSame(moment(), 'day');
    return (
      <View key={day.date} style={styles.card}>
        <View style={styles.dateBox}>
          <Text style={styles.dateDay}>{moment(day.date).format('DD')}</Text>
          <Text style={styles.dateMon}>{moment(day.date).format('MMM')}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardTitle}>
            {moment(day.date).format('dddd')}
            {isToday ? ' · Today' : ''}
          </Text>
          <Text style={styles.cardSub} numberOfLines={2}>
            {day.day_off || 'Day off'}
          </Text>
          {request?.status === 'Rejected' && !!request.manager_remarks && (
            <Text style={styles.remarkText} numberOfLines={2}>
              Manager: {request.manager_remarks}
            </Text>
          )}
          {!day.approval_needed && !request && (
            <Text style={styles.mutedText}>No approval needed</Text>
          )}
        </View>
        <View style={styles.right}>
          {request?.status && request.status !== 'Cancelled' && (
            <StatusPill status={request.status} />
          )}
          {/* can_request stays true while the switch is off, so also
              check approval_needed */}
          {day.approval_needed && day.can_request && (
            <TouchableOpacity
              style={styles.askBtn}
              onPress={() => setAsking(day)}>
              <Text style={styles.askText}>
                {request?.status === 'Rejected' ? 'Ask again' : 'Ask'}
              </Text>
            </TouchableOpacity>
          )}
          {request?.status === 'Pending' && (
            <TouchableOpacity
              disabled={isCancelling}
              onPress={() => cancelRequest(request.name)}>
              <Text style={styles.cancelLink}>Cancel</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  const renderRequest = (r: HolidayWorkRequest) => (
    <View key={r.name} style={styles.requestRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.cardTitle}>
          {moment(r.date).format('ddd, DD MMM YYYY')}
        </Text>
        {!!r.day_off && <Text style={styles.cardSub}>{r.day_off}</Text>}
        {!!r.reason && (
          <Text style={styles.reasonText} numberOfLines={2}>
            {r.reason}
          </Text>
        )}
        {!!r.manager_remarks && (
          <Text style={styles.remarkText}>Manager: {r.manager_remarks}</Text>
        )}
      </View>
      <StatusPill status={r.status} />
    </View>
  );

  return (
    <SafeAreaView style={[flexCol, { flex: 1, backgroundColor: Colors.lightBg }]}>
      <PageHeader
        title="Sundays & Holidays"
        navigation={() => navigation.goBack()}
      />
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.darkButton} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isFetching || isFetchingRequests}
              onRefresh={onRefresh}
            />
          }>
          <View style={styles.hint}>
            <Ionicons
              name="information-circle-outline"
              size={16}
              color="#475569"
            />
            <Text style={styles.hintText}>
              To work on a Sunday or holiday, ask your manager first. You can
              start your PJP once it is approved.
            </Text>
          </View>

          <Text style={styles.sectionTitle}>Coming days off</Text>
          {days.length ? (
            days.map(renderDay)
          ) : (
            <Text style={styles.emptyText}>
              No Sundays or holidays in the next 45 days.
            </Text>
          )}

          {requests.length > 0 && (
            <>
              <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
                My requests
              </Text>
              <View style={styles.requestsCard}>
                {requests.map(renderRequest)}
              </View>
            </>
          )}
        </ScrollView>
      )}

      <HolidayWorkRequestModal
        visible={!!asking}
        date={asking?.date}
        dayOff={asking?.day_off}
        onClose={() => setAsking(null)}
      />
    </SafeAreaView>
  );
};

export default HolidayWorkScreen;

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 16, paddingBottom: 40 },
  hint: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: '#EEF2F7',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  hintText: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  sectionTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: '#0F172A',
    marginBottom: 8,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.white,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  dateBox: {
    width: 44,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateDay: { fontFamily: Fonts.semiBold, fontSize: 16, color: '#0F172A' },
  dateMon: { fontFamily: Fonts.regular, fontSize: 11, color: '#64748B' },
  cardTitle: { fontFamily: Fonts.semiBold, fontSize: 13, color: '#0F172A' },
  cardSub: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  mutedText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  remarkText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: '#B91C1C',
    marginTop: 3,
  },
  reasonText: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: '#475569',
    marginTop: 3,
  },
  right: { alignItems: 'flex-end', gap: 6 },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  pillText: { fontFamily: Fonts.semiBold, fontSize: 11 },
  askBtn: {
    backgroundColor: Colors.darkButton,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  askText: { fontFamily: Fonts.semiBold, fontSize: 12, color: Colors.white },
  cancelLink: {
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: '#DC2626',
  },
  emptyText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginVertical: 16,
  },
  requestsCard: {
    backgroundColor: Colors.white,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  requestRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
});
