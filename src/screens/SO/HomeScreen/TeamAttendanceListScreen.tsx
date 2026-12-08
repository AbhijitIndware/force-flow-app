import {
  StyleSheet,
  SafeAreaView,
  FlatList,
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import React from 'react';
import moment from 'moment';
import PageHeader from '../../../components/ui/PageHeader';
import {flexCol} from '../../../utils/styles';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {SoAppStackParamList} from '../../../types/Navigation';
import {useGetAsmAttendanceTabQuery} from '../../../features/base/base-api';
import {TeamAttendanceRow} from '../../../components/SO/HomeScreen/MyTeamSection';
import {Fonts} from '../../../constants';
import EmptyState from '../../../components/ui/EmptyState';

type NavigationProp = NativeStackNavigationProp<
  SoAppStackParamList,
  'TeamAttendanceListScreen'
>;

type Props = {
  navigation: NavigationProp;
  route: any;
};

const IN_STATUSES = ['Present', 'Half Day', 'Work From Home'];

/** First and last day of the period Home asked for (month or dates). */
const periodOf = (p: any): {from: string; to: string} | null => {
  if (p?.month && p?.year) {
    const m = moment({year: p.year, month: p.month - 1, day: 1});
    return {
      from: m.format('YYYY-MM-DD'),
      to: m.clone().endOf('month').format('YYYY-MM-DD'),
    };
  }
  if (p?.from_date && p?.to_date) {
    return {from: p.from_date, to: p.to_date};
  }
  return null;
};

/** "December 2026", or "1 Nov – 30 Nov 2026" for dates. */
const periodLabelOf = (p: any) => {
  if (p?.month && p?.year) {
    return moment({year: p.year, month: p.month - 1, day: 1}).format(
      'MMMM YYYY',
    );
  }
  const f = moment(p?.from_date, 'YYYY-MM-DD');
  const t = moment(p?.to_date, 'YYYY-MM-DD');
  if (!f.isValid() || !t.isValid()) {
    return '';
  }
  return `${f.format(f.year() === t.year() ? 'D MMM' : 'D MMM YYYY')} – ${t.format(
    'D MMM YYYY',
  )}`;
};

const TeamAttendanceListScreen = ({navigation, route}: Props) => {
  // The same params as Home's "My team" card, so this follows Home's month.
  const {apiParams, today} = route?.params;
  const period = periodOf(apiParams);
  const includesToday =
    !!period && period.from <= today && today <= period.to;

  const {data, isFetching, isError, refetch} =
    useGetAsmAttendanceTabQuery(apiParams);

  const records = data?.message?.records ?? [];
  const summary = data?.message?.summary;
  const presentToday =
    summary?.present_today ??
    records.filter((r: any) => IN_STATUSES.includes(r.today_status ?? ''))
      .length;
  const teamSize = summary?.team_size ?? records.length;

  const header = (
    <PageHeader title="Team Attendance" navigation={() => navigation.goBack()} />
  );

  // ── Loading ─────────────────────────────────────────
  if (isFetching && !data) {
    return (
      <SafeAreaView style={[flexCol, styles.container]}>
        {header}
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FFB302" />
          <Text style={styles.infoText}>Loading Attendance...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // ── Error ───────────────────────────────────────────
  if (isError) {
    return (
      <SafeAreaView style={[flexCol, styles.container]}>
        {header}
        <View style={styles.center}>
          <Text style={styles.errorText}>Failed to load data</Text>
          <TouchableOpacity onPress={refetch} style={styles.retryBtn}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[flexCol, styles.container]}>
      {header}

      <FlatList
        data={records}
        keyExtractor={(item: any) => item.employee_id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.summaryCard}>
            <Text style={styles.period}>{periodLabelOf(apiParams)}</Text>
            {/* present / total are person-days added up across the team
                (each member's working days), not days of one person. */}
            {summary && (
              <Text style={styles.summaryLine}>
                {summary.attendance_rate ?? 0}% attendance ·{' '}
                {summary.present ?? 0} of {summary.total ?? 0} working{' '}
                {summary.total === 1 ? 'day' : 'days'} · {records.length}{' '}
                {records.length === 1 ? 'person' : 'people'}
              </Text>
            )}
            {includesToday && (
              <Text style={styles.summarySub}>
                {presentToday} of {teamSize} checked in today
              </Text>
            )}
          </View>
        }
        ItemSeparatorComponent={() => <View style={styles.rowSep} />}
        ListEmptyComponent={
          <EmptyState message="No records found" />
        }
        renderItem={({item: r}) => (
          <View style={styles.rowWrap}>
            <TeamAttendanceRow
              r={r}
              detailed
              includesToday={includesToday}
              onPress={() =>
                navigation.navigate('TeamDetailScreen', {
                  employee_id: r.employee_id,
                  date: today,
                })
              }
            />
          </View>
        )}
      />
    </SafeAreaView>
  );
};

export default TeamAttendanceListScreen;

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#F0F2F6'},

  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  infoText: {marginTop: 10, color: '#828282'},
  errorText: {fontSize: 14, fontWeight: '600'},

  retryBtn: {
    marginTop: 10,
    backgroundColor: '#FFB302',
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: {color: '#fff', fontWeight: '600'},

  listContent: {padding: 16, paddingBottom: 40},

  summaryCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    elevation: 2,
    gap: 4,
  },
  period: {fontFamily: Fonts.semiBold, fontSize: 15, color: '#1A1A1A'},
  summaryLine: {fontFamily: Fonts.medium, fontSize: 13, color: '#1A1A1A'},
  summarySub: {fontFamily: Fonts.regular, fontSize: 12, color: '#828282'},

  rowWrap: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 2,
  },
  rowSep: {height: 8},

  emptyText: {
    textAlign: 'center',
    marginTop: 40,
    color: '#828282',
  },
});
