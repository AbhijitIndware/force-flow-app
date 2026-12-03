import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Calendar, ChevronDown, ChevronRight } from 'lucide-react-native';
import moment from 'moment';
import { C } from './Common';
import { Fonts } from '../../../constants';
import { formatINRShort } from '../../../utils/utils';

// Home for managers: the team's visits, orders and attendance for one period.
// No new API: api_get_pjp_target_vs_achievement, api_get_target_vs_achievement
// and api_get_attendance_tab, all with the same period.

const GREEN = '#0AB72A';
const GREY = '#828282';
const ROWS_SHOWN = 5;
const MONTHS_IN_MENU = 12;
const IN_STATUSES = ['Present', 'Half Day', 'Work From Home'];

export type MyTeamPeriodChoice =
  | { kind: 'month'; month: number; year: number }
  | { kind: 'dates' };

interface Props {
  /** "December 2026" or "1 Dec – 15 Dec 2026". */
  periodLabel: string;
  /** Short name for the attendance title: "December" or "1 Dec – 15 Dec". */
  periodShort: string;
  /** The month chosen, when a whole month is chosen. */
  selected?: { month: number; year: number };
  /** The period includes today: show today's status and "x of y today". */
  includesToday: boolean;
  onChoosePeriod: (choice: MyTeamPeriodChoice) => void;
  pjpSummary?: {
    total_planned?: number;
    total_visited?: number;
    total_unplanned?: number;
  };
  valueSummary?: {
    total_so?: number;
    total_target?: number;
    achievement_pct?: number;
  };
  attendance?: {
    summary?: {
      attendance_rate?: number;
      present_today?: number;
      team_size?: number;
    };
    records?: any[];
  };
  apiParams: any;
  today: string;
  navigation: any;
}

const num = (n?: number) => (Number(n) || 0).toLocaleString('en-IN');
const pctWidth = (p: number) =>
  `${Math.max(0, Math.min(100, p))}%` as `${number}%`;

export const todayLook = (status?: string | null) => {
  if (!status) {return null;}
  if (IN_STATUSES.includes(status)) {
    return { text: '● In', color: GREEN };
  }
  if (status === 'Not checked in') {
    return { text: '○ Not checked in', color: GREY };
  }
  // On Leave, Off and anything else, in its own words
  return { text: status, color: GREY };
};

const initialsOf = (r: any) =>
  r.initials ||
  (r.employee_name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w: string) => w[0])
    .join('')
    .toUpperCase();

type PeriodTitleProps = {
  title: string;
  menuTitle: string;
  periodLabel: string;
  selected?: { month: number; year: number };
  onChoosePeriod: (choice: MyTeamPeriodChoice) => void;
};

/** Card title with the period button and its menu (newest month first). */
export const PeriodTitle: React.FC<PeriodTitleProps> = ({
  title,
  menuTitle,
  periodLabel,
  selected,
  onChoosePeriod,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  // This month, last month and earlier months.
  const months = useMemo(() => {
    const now = moment().startOf('month');
    return Array.from({ length: MONTHS_IN_MENU }, (_, i) => {
      const m = now.clone().subtract(i, 'month');
      return {
        month: m.month() + 1,
        year: m.year(),
        label:
          i === 0
            ? `This month · ${m.format('MMMM YYYY')}`
            : i === 1
            ? `Last month · ${m.format('MMMM YYYY')}`
            : m.format('MMMM YYYY'),
      };
    });
    // Recomputed each time the menu opens, so it never starts on a stale month.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuOpen]);

  return (
    <>
      <View style={homeCardStyles.titleRow}>
        <Text style={homeCardStyles.title}>{title}</Text>
        <TouchableOpacity
          style={homeCardStyles.periodBtn}
          onPress={() => setMenuOpen(true)}
          hitSlop={6}>
          <Calendar size={13} color={C.accent} />
          <Text style={homeCardStyles.periodText} numberOfLines={1}>
            {periodLabel}
          </Text>
          <ChevronDown size={14} color={C.textMuted} />
        </TouchableOpacity>
      </View>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={homeCardStyles.backdrop} onPress={() => setMenuOpen(false)}>
          <Pressable style={homeCardStyles.menu}>
            <Text style={homeCardStyles.menuTitle}>{menuTitle}</Text>
            <ScrollView style={{ maxHeight: 380 }}>
              {months.map(m => {
                const active =
                  selected?.month === m.month && selected?.year === m.year;
                return (
                  <TouchableOpacity
                    key={`${m.year}-${m.month}`}
                    style={homeCardStyles.menuItem}
                    onPress={() => {
                      setMenuOpen(false);
                      onChoosePeriod({ kind: 'month', month: m.month, year: m.year });
                    }}>
                    <Text
                      style={[homeCardStyles.menuText, active && homeCardStyles.menuTextActive]}>
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                style={homeCardStyles.menuItem}
                onPress={() => {
                  setMenuOpen(false);
                  onChoosePeriod({ kind: 'dates' });
                }}>
                <Text style={[homeCardStyles.menuText, !selected && homeCardStyles.menuTextActive]}>
                  Choose dates…
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * One team member: initials, full name, "role · Present x of y days", and
 * today's status when the period includes today. `detailed` (Team
 * Attendance screen) adds the rate, half days and leave.
 */
export const TeamAttendanceRow: React.FC<{
  r: any;
  includesToday: boolean;
  onPress: () => void;
  detailed?: boolean;
}> = ({ r, includesToday, onPress, detailed }) => {
  const look = includesToday ? todayLook(r.today_status) : null;
  const days = Number(r.total_working_days) || 0;
  const role = r.role || r.designation;
  const halfDays = Number(r.half_days) || 0;
  const leaveDays = Number(r.leave_days) || 0;
  const extra = [
    halfDays > 0 ? plural(halfDays, 'half day', 'half days') : '',
    leaveDays > 0 ? `${plural(leaveDays, 'day', 'days')} leave` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <TouchableOpacity style={homeCardStyles.row} activeOpacity={0.7} onPress={onPress}>
      <View style={homeCardStyles.avatar}>
        <Text style={homeCardStyles.avatarText}>{initialsOf(r)}</Text>
      </View>
      <View style={homeCardStyles.rowInfo}>
        <Text style={homeCardStyles.rowName} numberOfLines={2}>
          {r.employee_name}
        </Text>
        {detailed && !!role && <Text style={homeCardStyles.rowSub}>{role}</Text>}
        <Text style={homeCardStyles.rowSub}>
          {!detailed && role ? `${role} · ` : ''}
          Present {r.days_present ?? 0} of {plural(days, 'day', 'days')}
          {detailed ? ` · ${r.attendance_rate ?? 0}%` : ''}
        </Text>
        {detailed && !!extra && <Text style={homeCardStyles.rowSub}>{extra}</Text>}
      </View>
      {look && (
        <Text style={[homeCardStyles.rowStatus, { color: look.color }]}>{look.text}</Text>
      )}
    </TouchableOpacity>
  );
};

export const MyTeamSection: React.FC<Props> = ({
  periodLabel,
  periodShort,
  selected,
  includesToday,
  onChoosePeriod,
  pjpSummary,
  valueSummary,
  attendance,
  apiParams,
  today,
  navigation,
}) => {
  // ── Visits: all visits = planned visited + unplanned ──
  const planned = pjpSummary?.total_planned ?? 0;
  const visited = pjpSummary?.total_visited ?? 0;
  const unplanned = pjpSummary?.total_unplanned ?? 0;
  const visitPct = planned > 0 ? (visited / planned) * 100 : 0;

  // ── Orders against the team target ──
  const so = valueSummary?.total_so ?? 0;
  const target = valueSummary?.total_target ?? 0;
  const orderPct = Number(valueSummary?.achievement_pct) || 0;

  // ── Present ──
  const records = attendance?.records ?? [];
  const summary = attendance?.summary;
  const presentToday =
    summary?.present_today ??
    records.filter(r => IN_STATUSES.includes(r.today_status)).length;
  const teamSize = summary?.team_size ?? records.length;

  const shown = records.slice(0, ROWS_SHOWN);

  return (
    <View style={homeCardStyles.section}>
      <View style={homeCardStyles.card}>
        <PeriodTitle
          title="My team"
          menuTitle="Show my team for"
          periodLabel={periodLabel}
          selected={selected}
          onChoosePeriod={onChoosePeriod}
        />

        {/* Three figures */}
        <View style={homeCardStyles.metricsRow}>
          <TouchableOpacity
            style={[homeCardStyles.metric, homeCardStyles.metricWide]}
            activeOpacity={0.7}
            onPress={() =>
              navigation.navigate('TeamPerformanceListScreen', {
                apiParams,
                today,
                mode: 'pjp',
              })
            }>
            <Text style={homeCardStyles.metricLabel}>Visits</Text>
            <Text style={homeCardStyles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {num(visited + unplanned)}
            </Text>
            <Text style={homeCardStyles.metricSub}>
              {num(visited)} of {num(planned)} planned · {num(unplanned)}{' '}
              unplanned
            </Text>
            <View style={homeCardStyles.bar}>
              <View style={[homeCardStyles.barFill, { width: pctWidth(visitPct) }]} />
            </View>
          </TouchableOpacity>

          <View style={homeCardStyles.metricDivider} />

          <TouchableOpacity
            style={[homeCardStyles.metric, homeCardStyles.metricWide]}
            activeOpacity={0.7}
            onPress={() =>
              navigation.navigate('TeamPerformanceListScreen', {
                apiParams,
                today,
                mode: 'value',
              })
            }>
            <Text style={homeCardStyles.metricLabel}>Orders</Text>
            <Text style={homeCardStyles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {formatINRShort(so)}
            </Text>
            <Text style={homeCardStyles.metricSub}>
              {target > 0
                ? `of ${formatINRShort(target)} target · ${orderPct}%`
                : 'No target set'}
            </Text>
            {target > 0 && (
              <View style={homeCardStyles.bar}>
                <View style={[homeCardStyles.barFill, { width: pctWidth(orderPct) }]} />
              </View>
            )}
          </TouchableOpacity>

          <View style={homeCardStyles.metricDivider} />

          <TouchableOpacity
            style={homeCardStyles.metric}
            activeOpacity={0.7}
            onPress={() =>
              navigation.navigate('TeamAttendanceListScreen', { apiParams, today })
            }>
            <Text style={homeCardStyles.metricLabel}>Present</Text>
            <Text style={homeCardStyles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {includesToday
                ? `${presentToday} of ${teamSize}`
                : `${summary?.attendance_rate ?? 0}%`}
            </Text>
            <Text style={homeCardStyles.metricSub}>
              {includesToday ? 'today' : 'average'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Team attendance, a list down the page */}
        {records.length > 0 && (
          <>
            <View style={homeCardStyles.sep} />
            <Text style={homeCardStyles.listTitle}>Team attendance · {periodShort}</Text>
            {shown.map((r: any) => (
              <TeamAttendanceRow
                key={r.employee_id}
                r={r}
                includesToday={includesToday}
                onPress={() =>
                  navigation.navigate('TeamDetailScreen', {
                    employee_id: r.employee_id,
                    date: today,
                  })
                }
              />
            ))}
            {records.length > ROWS_SHOWN && (
              <TouchableOpacity
                style={homeCardStyles.viewAll}
                onPress={() =>
                  navigation.navigate('TeamAttendanceListScreen', {
                    apiParams,
                    today,
                  })
                }>
                <Text style={homeCardStyles.viewAllText}>View all ({records.length})</Text>
                <ChevronRight size={14} color={C.accent} />
              </TouchableOpacity>
            )}
          </>
        )}
      </View>

    </View>
  );
};

export const homeCardStyles = StyleSheet.create({
  section: { paddingHorizontal: 16, paddingTop: 10, marginBottom: 10 },
  card: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 14,
    borderWidth: 0.5,
    borderColor: C.border,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: { fontFamily: Fonts.semiBold, fontSize: 15, color: C.text },
  periodBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
    backgroundColor: C.background,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: C.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  periodText: {
    flexShrink: 1,
    fontFamily: Fonts.medium,
    fontSize: 12,
    color: C.text,
  },

  metricsRow: { flexDirection: 'row', marginTop: 14 },
  metric: { flex: 0.8, gap: 2 },
  metricWide: { flex: 1.1 },
  metricDivider: { width: 1, backgroundColor: C.border, marginHorizontal: 8 },
  metricLabel: { fontFamily: Fonts.regular, fontSize: 11, color: C.textMuted },
  metricValue: { fontFamily: Fonts.semiBold, fontSize: 18, color: C.text },
  metricSub: {
    fontFamily: Fonts.regular,
    fontSize: 10,
    lineHeight: 13,
    color: C.textMuted,
  },
  bar: {
    height: 4,
    borderRadius: 2,
    backgroundColor: C.border,
    overflow: 'hidden',
    marginTop: 6,
  },
  barFill: { height: '100%', backgroundColor: C.accent, borderRadius: 2 },

  sep: { height: 1, backgroundColor: C.border, marginVertical: 12 },
  listTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    color: C.text,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: C.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: Fonts.semiBold, fontSize: 12, color: C.accent },
  rowInfo: { flex: 1, minWidth: 0 },
  rowName: { fontFamily: Fonts.medium, fontSize: 13, color: C.text },
  rowSub: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: C.textMuted,
    marginTop: 1,
  },
  rowStatus: {
    fontFamily: Fonts.medium,
    fontSize: 11,
    maxWidth: 110,
    textAlign: 'right',
  },
  viewAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingTop: 8,
  },
  viewAllText: { fontFamily: Fonts.medium, fontSize: 12, color: C.accent },

  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    padding: 32,
  },
  menu: { backgroundColor: C.white, borderRadius: 14, paddingVertical: 8 },
  menuTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
    color: C.text,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  menuItem: { paddingHorizontal: 16, paddingVertical: 11 },
  menuText: { fontFamily: Fonts.regular, fontSize: 14, color: C.text },
  menuTextActive: { fontFamily: Fonts.semiBold, color: C.accent },
});
