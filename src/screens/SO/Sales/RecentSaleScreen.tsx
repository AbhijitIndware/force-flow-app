import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Colors } from '../../../utils/colors';
import React from 'react';
import { Fonts } from '../../../constants';
import { Size } from '../../../utils/fontSize';
import { windowHeight, formatINR} from '../../../utils/utils';
import { EmployeeData } from '../../../types/baseType';
import SalesSummaryCards from '../../../components/SO/Sales/SalesSummaryCards';
import DateRangeBar from '../../../components/SO/Sales/DateRangeBar';

type Props = {
  navigation: any;
  data: EmployeeData[];
  isLoading: boolean;
  /** Dates of the list, e.g. "1 Dec – 2 Dec 2026". */
  periodLabel: string;
  fromDate: string;
  toDate: string;
  onChangeDates: (from: string, to: string) => void;
};

// ── Initials helper ───────────────────────────────────────────────────────────
const getInitials = (name?: string) => {
  if (!name) return '??';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const AVATAR_PALETTE = [
  { bg: '#FFF4EC', border: '#FDDBB8', text: '#C2540A' },
  { bg: '#F0FDF4', border: '#BBF7D0', text: '#166534' },
  { bg: '#EFF6FF', border: '#BFDBFE', text: '#1E40AF' },
  { bg: '#FDF4FF', border: '#E9D5FF', text: '#6B21A8' },
  { bg: '#FFF7ED', border: '#FED7AA', text: '#C2410C' },
];

// ── Card ──────────────────────────────────────────────────────────────────────
const SaleCard = ({ item, index }: { item: EmployeeData; index: number }) => {
  const palette = AVATAR_PALETTE[index % AVATAR_PALETTE.length];
  const initials = getInitials(item?.employee_name);

  return (
    <View style={styles.card}>
      {/* Top row */}
      <View style={styles.cardTop}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: palette.bg, borderColor: palette.border },
          ]}>
          <Text style={[styles.avatarText, { color: palette.text }]}>
            {initials}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.empName} numberOfLines={1}>
            {item?.employee_name || 'Unknown'}
          </Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{item?.designation || 'N/A'}</Text>
          </View>
        </View>
      </View>

      {/* Divider */}
      <View style={styles.divider} />

      {/* Stats row */}
      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Employee ID</Text>
          <Text style={[styles.statValue, { fontSize: 12 }]} numberOfLines={1}>
            {item?.employee_id || 'N/A'}
          </Text>
        </View>
        <View style={styles.statSep} />
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Quantity</Text>
          <Text style={[styles.statValue, styles.orangeText]}>
            {item?.total_qty ?? 0}
          </Text>
        </View>
        <View style={styles.statSep} />
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Amount</Text>
          <Text style={[styles.statValue, styles.greenText]}>
            {formatINR(item?.total_value ?? 0)}
          </Text>
        </View>
      </View>
    </View>
  );
};

// ── Main screen ───────────────────────────────────────────────────────────────
const RecentSaleScreen = ({
  data,
  isLoading,
  periodLabel,
  fromDate,
  toDate,
  onChangeDates,
}: Props) => {
  // The person's own orders: count and total of the rows listed below.
  const orders = data.reduce((n, r) => n + (Number(r.total_orders) || 0), 0);
  const value = data.reduce((n, r) => n + (Number(r.total_value) || 0), 0);
  return (
    <View style={styles.root}>
      <DateRangeBar from={fromDate} to={toDate} onChange={onChangeDates} />
      <SalesSummaryCards
        orders={orders}
        value={value}
        isLoading={isLoading}
        caption={`Your own orders · ${periodLabel}`}
      />
      {/* ── Content ── */}
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.orange} />
        </View>
      ) : data.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>You have no orders of your own in this period</Text>
        </View>
      ) : (
        <View style={{ paddingBottom: 30, paddingTop: 4 }}>
          {data.map((item, index) => (
            <SaleCard
              key={`${item.employee_id}-${index}-${item?.designation}`}
              item={item}
              index={index}
            />
          ))}
        </View>
      )}
    </View>
  );
};

export default RecentSaleScreen;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.lightBg,
    paddingHorizontal: 16,
    paddingTop: 10,
    marginBottom: 20,
  },

  // ── Card ──
  card: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    borderWidth: 0.5,
    borderColor: '#E2E4E9',
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 10,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 0.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: Fonts.semiBold,
    fontSize: 14,
  },
  empName: {
    fontFamily: Fonts.semiBold,
    fontSize: Size.xsmd,
    color: Colors.darkButton,
    lineHeight: 20,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginTop: 3,
  },
  badgeText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: '#6B7280',
  },

  divider: {
    height: 0.5,
    backgroundColor: '#E2E4E9',
    marginBottom: 12,
  },

  // ── Stats ──
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  statSep: {
    width: 0.5,
    height: 32,
    backgroundColor: '#E2E4E9',
  },
  statLabel: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: '#9CA3AF',
    marginBottom: 3,
    textAlign: 'center',
  },
  statValue: {
    fontFamily: Fonts.semiBold,
    fontSize: Size.xsmd,
    color: Colors.darkButton,
    textAlign: 'center',
  },
  orangeText: { color: Colors.orange },
  greenText: { color: Colors.sucess },

  // ── States ──
  centered: {
    height: windowHeight * 0.4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: Fonts.regular,
    fontSize: Size.sm,
    color: '#9CA3AF',
  },
});
