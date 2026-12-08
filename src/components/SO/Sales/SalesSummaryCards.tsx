import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ClipboardPenLine, MapPinCheck } from 'lucide-react-native';
import moment from 'moment';
import { Colors } from '../../../utils/colors';
import { Fonts } from '../../../constants';
import { Size } from '../../../utils/fontSize';
import { formatINR } from '../../../utils/utils';

/** "2026-12-01", "2026-12-02" → "1 Dec – 2 Dec 2026". */
export const salesRangeLabel = (from?: string, to?: string) => {
  const f = moment(from, 'YYYY-MM-DD');
  const t = moment(to, 'YYYY-MM-DD');
  if (!f.isValid() || !t.isValid()) {return '';}
  return `${f.format(f.year() === t.year() ? 'D MMM' : 'D MMM YYYY')} – ${t.format(
    'D MMM YYYY',
  )}`;
};

type Props = {
  orders?: number;
  value?: number;
  /** Whose orders and which dates, e.g. "Your own orders · 1 Dec – 2 Dec 2026". */
  caption: string;
  isLoading?: boolean;
};

/**
 * Orders and Value for the list under them (Individual and Team tabs of
 * Sales). Each tab passes the figures of its own call.
 */
const SalesSummaryCards = ({ orders, value, caption, isLoading }: Props) => (
  <View style={styles.wrap}>
    <View style={styles.row}>
      <View style={styles.card}>
        <View style={[styles.icon, { backgroundColor: Colors.holdLight }]}>
          <ClipboardPenLine strokeWidth={1.4} color={Colors.orange} size={18} />
        </View>
        <View style={styles.text}>
          <Text style={styles.num} numberOfLines={1}>
            {isLoading ? '—' : orders ?? 0}
          </Text>
          <Text style={styles.label}>Orders</Text>
        </View>
      </View>
      <View style={styles.card}>
        <View style={[styles.icon, { backgroundColor: Colors.lightSuccess }]}>
          <MapPinCheck strokeWidth={1.4} color={Colors.success} size={18} />
        </View>
        <View style={styles.text}>
          <Text
            style={styles.num}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}>
            {isLoading ? '—' : formatINR(value, { fixed2: true })}
          </Text>
          <Text style={styles.label}>Value</Text>
        </View>
      </View>
    </View>
    {!!caption && <Text style={styles.caption}>{caption}</Text>}
  </View>
);

export default SalesSummaryCards;

const styles = StyleSheet.create({
  wrap: { marginTop: 4, marginBottom: 4 },
  row: { flexDirection: 'row', gap: 10 },
  card: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#9F9D9D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // flex + minWidth 0 so long amounts shrink inside the card
  text: { flex: 1, minWidth: 0, gap: 2 },
  num: {
    fontFamily: Fonts.semiBold,
    fontSize: Size.md,
    color: Colors.darkButton,
    lineHeight: 20,
  },
  label: { fontFamily: Fonts.regular, fontSize: 11, color: '#888' },
  caption: {
    fontFamily: Fonts.regular,
    fontSize: Size.xxs,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 8,
  },
});
