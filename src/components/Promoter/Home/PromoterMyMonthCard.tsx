import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import moment from 'moment';
import { homeCardStyles as styles } from '../../SO/HomeScreen/MyTeamSection';
import { C } from '../../SO/HomeScreen/Common';
import { Fonts } from '../../../constants';
import { formatINRShort } from '../../../utils/utils';
import { IPromoterHomeData } from '../../../types/baseType';

// Promoter Home: this month in pieces (promoter targets are set in pieces),
// from get_promoter_home → target. Current month only, no month menu.

const qty = (n?: number) => Math.round(Number(n) || 0).toLocaleString('en-IN');
const pct = (n?: number) => `${Math.round(Number(n) || 0)}%`;
const pctWidth = (p?: number) =>
  `${Math.max(0, Math.min(100, Number(p) || 0))}%` as `${number}%`;

type Props = { target?: IPromoterHomeData['target'] };

export const PromoterMyMonthCard: React.FC<Props> = ({ target: t }) => {
  const month = t?.month ? moment(t.month, 'YYYY-MM') : moment();
  const targetQty = Number(t?.target_qty) || 0;
  const sold = Number(t?.sold_qty) || 0;
  const focusTarget = Number(t?.focus_target_qty) || 0;
  const hasTarget = targetQty > 0;

  // Pieces a day still needed: what is left ÷ days left (today included).
  const daysLeft = moment().daysInMonth() - moment().date() + 1;
  const left = targetQty - sold;
  const perDay = Math.ceil(left / Math.max(1, daysLeft));

  const rank = t?.rank ? Number(t.rank) : 0;
  const top10 = rank > 0 && rank <= 10;

  return (
    <View style={styles.section}>
      <View style={styles.card}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>My month</Text>
          <Text style={local.period}>{month.format('MMMM YYYY')}</Text>
        </View>

        <View style={styles.metricsRow}>
          <View style={[styles.metric, styles.metricWide]}>
            <Text style={styles.metricLabel}>Sold</Text>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {qty(sold)} pcs
            </Text>
            {hasTarget && (
              <>
                <Text style={styles.metricSub}>
                  of {qty(targetQty)} · {pct(t?.achieved_pct)}
                </Text>
                <View style={styles.bar}>
                  <View
                    style={[styles.barFill, { width: pctWidth(t?.achieved_pct) }]}
                  />
                </View>
              </>
            )}
          </View>

          <View style={styles.metricDivider} />

          <View style={[styles.metric, styles.metricWide]}>
            <Text style={styles.metricLabel}>Focus items</Text>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {qty(t?.focus_sold_qty)} pcs
            </Text>
            {focusTarget > 0 && (
              <>
                <Text style={styles.metricSub}>
                  of {qty(focusTarget)} · {pct(t?.focus_pct)}
                </Text>
                <View style={styles.bar}>
                  <View style={[styles.barFill, { width: pctWidth(t?.focus_pct) }]} />
                </View>
              </>
            )}
          </View>

          <View style={styles.metricDivider} />

          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Value</Text>
            <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>
              {formatINRShort(t?.achieved_value)}
            </Text>
            <Text style={styles.metricSub}>sold</Text>
          </View>
        </View>

        <View style={styles.sep} />
        {hasTarget ? (
          <View style={local.footer}>
            {rank > 0 && (
              <Text style={local.place}>
                {top10 ? '🥇' : '🏅'} #{rank} of {t?.rank_of} promoters this month
                {top10 ? ' · Among the best this month' : ''}
              </Text>
            )}
            <Text style={local.need}>
              {left <= 0
                ? 'Target reached 🎉'
                : `${qty(perDay)} pcs a day needed to reach ${qty(targetQty)}`}
            </Text>
          </View>
        ) : (
          <Text style={local.need}>
            No target set for {month.format('MMMM')} yet
          </Text>
        )}
      </View>
    </View>
  );
};

const local = StyleSheet.create({
  period: { fontFamily: Fonts.medium, fontSize: 12, color: C.textMuted },
  footer: { gap: 2 },
  place: { fontFamily: Fonts.medium, fontSize: 13, color: C.text },
  need: { fontFamily: Fonts.regular, fontSize: 12, color: C.textMuted },
});
