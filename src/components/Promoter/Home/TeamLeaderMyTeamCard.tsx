import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import moment from 'moment';
import { homeCardStyles as styles } from '../../SO/HomeScreen/MyTeamSection';
import { C } from '../../SO/HomeScreen/Common';
import { Fonts } from '../../../constants';
import { useGetTeamTargetsQuery } from '../../../features/base/promoter-base-api';
import { TeamTargetRow } from '../../../types/baseType';

// Team Leader Home: the team's pieces against target this month, and who is
// doing best. From supervisor_api.get_team_targets (the call the team
// targets screen uses). Current month only.

const BEST_SHOWN = 5;
const MEDALS = ['🥇', '🥈', '🥉'];

const qty = (n?: number) => Math.round(Number(n) || 0).toLocaleString('en-IN');
const pct = (n?: number) => `${Math.round(Number(n) || 0)}%`;
const pctWidth = (p?: number) =>
  `${Math.max(0, Math.min(100, Number(p) || 0))}%` as `${number}%`;

export const TeamLeaderMyTeamCard: React.FC<{ navigation: any }> = ({
  navigation,
}) => {
  const month = moment().startOf('month');
  const { data } = useGetTeamTargetsQuery({
    month: month.format('YYYY-MM-DD'),
    page_size: 100,
  });
  const totals = data?.message?.data?.totals;
  const rows = data?.message?.data?.rows;
  const hasTarget = (Number(totals?.target) || 0) > 0;

  // Best 5: by % against target, leaving out promoters with no target. When
  // no one has a target this month, by pieces sold.
  const best = useMemo(() => {
    const list = (rows ?? []).filter(
      (r: TeamTargetRow) => !hasTarget || (Number(r.target_qty) || 0) > 0,
    );
    const key = (r: TeamTargetRow) =>
      Number(hasTarget ? r.achieved_pct : r.net_sold) || 0;
    return [...list].sort((a, b) => key(b) - key(a)).slice(0, BEST_SHOWN);
  }, [rows, hasTarget]);

  const behind = Number(totals?.behind) || 0;

  return (
    <View style={styles.section}>
      <View style={styles.card}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>My team</Text>
          <Text style={local.period}>{month.format('MMMM YYYY')}</Text>
        </View>

        <View style={styles.metricsRow}>
          <View style={[styles.metric, styles.metricWide]}>
            <Text style={styles.metricLabel}>Team sold</Text>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {qty(totals?.net_sold)} pcs
            </Text>
            {hasTarget && (
              <>
                <Text style={styles.metricSub}>
                  of {qty(totals?.target)} · {pct(totals?.achieved_pct)}
                </Text>
                <View style={styles.bar}>
                  <View
                    style={[styles.barFill, { width: pctWidth(totals?.achieved_pct) }]}
                  />
                </View>
              </>
            )}
          </View>

          <View style={styles.metricDivider} />

          <View style={[styles.metric, styles.metricWide]}>
            <Text style={styles.metricLabel}>Focus items</Text>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {qty(totals?.focus_net_sold)} pcs
            </Text>
            {(Number(totals?.focus_target) || 0) > 0 && (
              <>
                <Text style={styles.metricSub}>
                  of {qty(totals?.focus_target)} · {pct(totals?.focus_pct)}
                </Text>
                <View style={styles.bar}>
                  <View
                    style={[styles.barFill, { width: pctWidth(totals?.focus_pct) }]}
                  />
                </View>
              </>
            )}
          </View>

          <View style={styles.metricDivider} />

          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Behind</Text>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {behind}
            </Text>
            <Text style={styles.metricSub}>
              of {Number(totals?.promoters) || 0}
              {'\n'}under 50%
            </Text>
          </View>
        </View>

        {!hasTarget && !!totals && (
          <Text style={[local.note, { marginTop: 10 }]}>
            No targets set for {month.format('MMMM')} yet
          </Text>
        )}

        {best.length > 0 && (
          <>
            <View style={styles.sep} />
            <Text style={styles.listTitle}>Doing best this month</Text>
            {best.map((r, i) => (
              <View key={r.employee} style={local.row}>
                <Text style={local.place}>{MEDALS[i] ?? String(i + 1)}</Text>
                <View style={local.rowInfo}>
                  <Text style={local.name} numberOfLines={1}>
                    {r.employee_name}
                    {r.store_name ? (
                      <Text style={local.store}> · {r.store_name}</Text>
                    ) : null}
                  </Text>
                  {hasTarget && (
                    <View style={[styles.bar, local.rowBar]}>
                      <View
                        style={[styles.barFill, { width: pctWidth(r.achieved_pct) }]}
                      />
                    </View>
                  )}
                </View>
                <Text style={local.value}>
                  {hasTarget ? pct(r.achieved_pct) : `${qty(r.net_sold)} pcs`}
                </Text>
              </View>
            ))}
          </>
        )}

        {!!totals && (
          <View style={local.footer}>
            {behind > 0 ? (
              <TouchableOpacity
                hitSlop={6}
                onPress={() =>
                  navigation.navigate('TeamTargetsScreen', { show: 'behind' })
                }>
                <Text style={local.push}>
                  Needs a push: {behind} under 50%
                </Text>
              </TouchableOpacity>
            ) : (
              <View />
            )}
            <TouchableOpacity
              style={styles.viewAll}
              hitSlop={6}
              onPress={() => navigation.navigate('TeamTargetsScreen')}>
              <Text style={styles.viewAllText}>View all</Text>
              <ChevronRight size={14} color={C.accent} />
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );
};

const local = StyleSheet.create({
  period: { fontFamily: Fonts.medium, fontSize: 12, color: C.textMuted },
  note: { fontFamily: Fonts.regular, fontSize: 12, color: C.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  place: { width: 22, textAlign: 'center', fontSize: 14, color: C.textMuted },
  rowInfo: { flex: 1, minWidth: 0 },
  name: { fontFamily: Fonts.medium, fontSize: 13, color: C.text },
  store: { fontFamily: Fonts.regular, fontSize: 12, color: C.textMuted },
  rowBar: { marginTop: 4, height: 3 },
  value: { fontFamily: Fonts.semiBold, fontSize: 13, color: C.text },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  push: { fontFamily: Fonts.medium, fontSize: 12, color: '#D97706' },
});
