import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {formatINRShort} from '../../../utils/utils';
import {MyMonthResponse} from '../../../types/baseType';
import {
  MyTeamPeriodChoice,
  PeriodTitle,
  homeCardStyles as styles,
  todayLook,
} from './MyTeamSection';

// Home for someone without a team (SO, ISR, an ASE with no one under them):
// their own visits, orders and attendance for one period, from
// api_get_my_month. Same look and period menu as "My team".

interface Props {
  /** "December 2026" or "1 Dec – 15 Dec 2026". */
  periodLabel: string;
  /** The month chosen, when a whole month is chosen. */
  selected?: {month: number; year: number};
  /** The period includes today: show today's status under Present. */
  includesToday: boolean;
  onChoosePeriod: (choice: MyTeamPeriodChoice) => void;
  data?: MyMonthResponse;
}

const num = (n?: number) => (Number(n) || 0).toLocaleString('en-IN');
const pctWidth = (p: number) =>
  `${Math.max(0, Math.min(100, p))}%` as `${number}%`;

export const MyMonthSection: React.FC<Props> = ({
  periodLabel,
  selected,
  includesToday,
  onChoosePeriod,
  data,
}) => {
  // ── Visits: all visits = planned visited + unplanned ──
  const planned = data?.visits?.planned ?? 0;
  const plannedVisited = data?.visits?.planned_visited ?? 0;
  const unplanned = data?.visits?.unplanned ?? 0;
  const allVisits = data?.visits?.all_visits ?? plannedVisited + unplanned;
  const visitPct = planned > 0 ? (plannedVisited / planned) * 100 : 0;

  // ── Orders against the person's target ──
  const value = data?.orders?.value ?? 0;
  const target = data?.orders?.target ?? 0;
  const orderPct = Number(data?.orders?.achievement_pct) || 0;
  const waiting = data?.orders?.waiting_for_approval ?? 0;

  // ── Present ──
  const workingDays = data?.attendance?.working_days ?? 0;
  const daysPresent = data?.attendance?.days_present ?? 0;
  const look = includesToday ? todayLook(data?.attendance?.today_status) : null;

  return (
    <View style={styles.section}>
      <View style={styles.card}>
        <PeriodTitle
          title="My month"
          menuTitle="Show my figures for"
          periodLabel={periodLabel}
          selected={selected}
          onChoosePeriod={onChoosePeriod}
        />

        <View style={styles.metricsRow}>
          {/* Visits: all visits; planned visited of planned; unplanned. */}
          <View style={local.col}>
            <Text style={styles.metricLabel}>Visits</Text>
            <Text
              style={styles.metricValue}
              numberOfLines={1}
              adjustsFontSizeToFit>
              {num(allVisits)}
            </Text>
            <Text style={styles.metricSub} numberOfLines={1}>
              {num(plannedVisited)} of {num(planned)} planned
            </Text>
            <Text style={styles.metricSub} numberOfLines={1}>
              {num(unplanned)} unplanned
            </Text>
            {planned > 0 && (
              <>
                <View style={local.spacer} />
                <View style={[styles.bar, local.barBottom]}>
                  <View style={[styles.barFill, {width: pctWidth(visitPct)}]} />
                </View>
              </>
            )}
          </View>

          <View style={styles.metricDivider} />

          {/* Orders: approved value against the target. */}
          <View style={local.col}>
            <Text style={styles.metricLabel}>Orders</Text>
            <Text
              style={styles.metricValue}
              numberOfLines={1}
              adjustsFontSizeToFit>
              {formatINRShort(value)}
            </Text>
            {target > 0 ? (
              <>
                <Text style={styles.metricSub} numberOfLines={1}>
                  of {formatINRShort(target)} target
                </Text>
                <Text style={styles.metricSub} numberOfLines={1}>
                  {orderPct}% achieved
                </Text>
              </>
            ) : (
              <Text style={styles.metricSub} numberOfLines={1}>
                No target set
              </Text>
            )}
            {waiting > 0 && (
              <Text style={[styles.metricSub, local.waiting]} numberOfLines={2}>
                + {num(waiting)} waiting for approval
              </Text>
            )}
            {target > 0 && (
              <>
                <View style={local.spacer} />
                <View style={[styles.bar, local.barBottom]}>
                  <View style={[styles.barFill, {width: pctWidth(orderPct)}]} />
                </View>
              </>
            )}
          </View>

          <View style={styles.metricDivider} />

          {/* Present: days present of working days; today's status, or the
              rate for a past period. */}
          <View style={local.col}>
            <Text style={styles.metricLabel}>Present</Text>
            <Text
              style={styles.metricValue}
              numberOfLines={1}
              adjustsFontSizeToFit>
              {daysPresent} of {workingDays}
            </Text>
            <Text style={styles.metricSub} numberOfLines={1}>
              {workingDays === 1 ? 'day' : 'days'} present
            </Text>
            {look ? (
              <Text
                style={[styles.metricSub, {color: look.color}]}
                numberOfLines={2}>
                {look.text}
              </Text>
            ) : (
              !includesToday && (
                <Text style={styles.metricSub} numberOfLines={1}>
                  {data?.attendance?.attendance_rate ?? 0}% attendance
                </Text>
              )
            )}
          </View>
        </View>
      </View>
    </View>
  );
};

const local = StyleSheet.create({
  // Three equal columns; a bar, when shown, sits at the bottom so the bars
  // line up across columns.
  col: {flex: 1, gap: 2, minWidth: 0},
  spacer: {flexGrow: 1, minHeight: 4},
  barBottom: {marginTop: 0},
  waiting: {color: '#D97706'},
});
