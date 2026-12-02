import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors } from '../../../utils/colors';
import React, { useState } from 'react';
import { Fonts } from '../../../constants';
import { Size } from '../../../utils/fontSize';
import { Search, X } from 'lucide-react-native';
import { windowHeight, formatINR} from '../../../utils/utils';
import { EmployeeData } from '../../../types/baseType';
import DateRangeBar from '../../../components/SO/Sales/DateRangeBar';
import SalesSummaryCards from '../../../components/SO/Sales/SalesSummaryCards';

type Props = {
  navigation: any;
  data: EmployeeData[];
  isLoading: boolean;
  /** Team tab dates, YYYY-MM-DD. The top cards use the same dates. */
  /** Totals of the team call, for the dates chosen. */
  summary?: { total_orders?: number; total_value?: number };
  periodLabel: string;
  fromDate: string;
  toDate: string;
  onChangeDates: (from: string, to: string) => void;
};

/** Any part of name, employee number, ID or designation, any case. */
const matchesSearch = (item: EmployeeData, q: string) =>
  [item?.employee_name, item?.employee_number, item?.employee_id, item?.designation]
    .some(v => String(v ?? '').toLowerCase().includes(q));

// ── Initials helper ──────────────────────────────────────────────────────────
const getInitials = (name?: string) => {
  if (!name) return '??';
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// Cycle through a few warm/neutral avatar palette pairs
const AVATAR_PALETTE = [
  { bg: '#FFF4EC', border: '#FDDBB8', text: '#C2540A' },
  { bg: '#F0FDF4', border: '#BBF7D0', text: '#166534' },
  { bg: '#EFF6FF', border: '#BFDBFE', text: '#1E40AF' },
  { bg: '#FDF4FF', border: '#E9D5FF', text: '#6B21A8' },
  { bg: '#FFF7ED', border: '#FED7AA', text: '#C2410C' },
];

// ── Card component ────────────────────────────────────────────────────────────
const SaleCard = ({ item, index }: { item: EmployeeData; index: number }) => {
  const palette = AVATAR_PALETTE[index % AVATAR_PALETTE.length];
  const initials = getInitials(item?.employee_name);

  return (
    <View style={styles.card}>
      {/* Top row — avatar + name + designation */}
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
        {/* <View style={styles.stat}>
          <Text style={styles.statLabel}>Employee ID</Text>
          <Text style={[styles.statValue, { fontSize: 12 }]} numberOfLines={1}>
            {item?.employee_id || 'N/A'}
          </Text>
        </View> */}
        <View style={styles.statSep} />
        <View style={styles.stat}>
          <Text style={styles.statLabel}>Total Orders</Text>
          <Text style={[styles.statValue, styles.orangeText]}>
            {item?.total_orders ?? 0}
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
const RecentTeamSaleScreen = ({
  data,
  isLoading,
  summary,
  periodLabel,
  fromDate,
  toDate,
  onChangeDates,
}: Props) => {
  // Searches the list already loaded; no API call. The tab content unmounts
  // when the tab changes, so the search is cleared then.
  const [isSearchVisible, setSearchVisible] = useState(false);
  const [search, setSearch] = useState('');

  const q = search.trim().toLowerCase();
  const rows = q ? data.filter(item => matchesSearch(item, q)) : data;

  const closeSearch = () => {
    setSearch('');
    setSearchVisible(false);
  };

  return (
    <View style={styles.root}>
      <DateRangeBar from={fromDate} to={toDate} onChange={onChangeDates} />
      <SalesSummaryCards
        orders={summary?.total_orders}
        value={summary?.total_value}
        isLoading={isLoading}
        caption={`Your team's approved orders · ${periodLabel}`}
      />

      {/* ── Header bar: title + search ── */}
      <View style={styles.headerBar}>
        {isSearchVisible ? (
          <View style={styles.searchContainer}>
            <View style={styles.searchIconWrapper}>
              <Search size={18} color="#64748B" strokeWidth={2} />
            </View>
            <TextInput
              style={styles.searchInput}
              placeholder="Search by name, employee no., designation..."
              placeholderTextColor="#94A3B8"
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              autoFocus
            />
            {search.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearch('')}
                style={styles.clearIconWrapper}>
                <X size={16} color="#94A3B8" />
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={closeSearch} style={styles.closeSearchBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <>
            <Text style={styles.headerTitle}>Team members</Text>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={() => setSearchVisible(true)}>
              <Search size={16} color={Colors.darkButton} strokeWidth={1.8} />
            </TouchableOpacity>
          </>
        )}
      </View>

      {/* ── Content ── */}
      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={Colors.orange} />
        </View>
      ) : data.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>
            Your team has no approved orders in this period
          </Text>
        </View>
      ) : rows.length === 0 ? (
        <View style={styles.centered}>
          <Text style={styles.emptyText}>No team member found</Text>
        </View>
      ) : (
        <View style={{ paddingBottom: 30, paddingTop: 4 }}>
          {rows.map((item, index) => (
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

export default RecentTeamSaleScreen;

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.lightBg,
    paddingHorizontal: 16,
    paddingTop: 10,
    marginBottom: 20,
  },

  // ── Header ──
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 42,
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: '#E2E4E9',
    marginBottom: 8,
  },
  // Search: same look as the Distributor tab.
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 36,
  },
  searchIconWrapper: { marginRight: 8 },
  searchInput: {
    flex: 1,
    fontFamily: Fonts.regular,
    fontSize: Size.xs,
    color: Colors.darkButton,
    padding: 0,
  },
  clearIconWrapper: { padding: 4 },
  closeSearchBtn: { marginLeft: 10, paddingVertical: 4 },
  cancelText: {
    fontFamily: Fonts.medium,
    fontSize: Size.xs,
    color: '#64748B',
  },
  headerTitle: {
    fontFamily: Fonts.semiBold,
    fontSize: Size.xsmd,
    color: Colors.darkButton,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.white,
    borderWidth: 0.5,
    borderColor: '#E2E4E9',
    alignItems: 'center',
    justifyContent: 'center',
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
    textAlign: 'center',
    paddingHorizontal: 20,
  },
});
