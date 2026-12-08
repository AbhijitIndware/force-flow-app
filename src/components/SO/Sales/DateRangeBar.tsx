import React, { useState } from 'react';
import {
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import moment from 'moment';
import { Calendar, ChevronDown, X } from 'lucide-react-native';

// From / To boxes, the same look as the Sales Dashboard. Dates are
// YYYY-MM-DD; no future dates; if From goes past To (or To before From),
// the other one moves with it.

const API_FMT = 'YYYY-MM-DD';

const C = {
  bg: '#F0F2F6',
  surface: '#FFFFFF',
  accent: '#FFB302',
  accentSoft: '#FFF8E1',
  amber: '#FF7B00',
  text: '#1A1A1A',
  textSub: '#4F4F4F',
  textMuted: '#828282',
  border: '#E0E0E0',
};

type Props = {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
};

const toDate = (s: string) => moment(s, API_FMT).toDate();
const toLabel = (s: string) => moment(s, API_FMT).format('DD MMM YYYY');

const DateRangeBar: React.FC<Props> = ({ from, to, onChange }) => {
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const [iosTemp, setIosTemp] = useState<Date>(new Date());

  const open = (which: 'from' | 'to') => {
    setIosTemp(toDate(which === 'from' ? from : to));
    setPicking(which);
  };

  const apply = (which: 'from' | 'to', d: Date) => {
    const v = moment(d).format(API_FMT);
    if (which === 'from') {
      onChange(v, v > to ? v : to);
    } else {
      onChange(v < from ? v : from, v);
    }
  };

  const onAndroid = (e: DateTimePickerEvent, d?: Date) => {
    const which = picking;
    setPicking(null);
    if (e.type === 'set' && d && which) {
      apply(which, d);
    }
  };

  const box = (which: 'from' | 'to', value: string) => (
    <TouchableOpacity
      style={styles.dateBox}
      onPress={() => open(which)}
      activeOpacity={0.75}>
      <View style={styles.icon}>
        <Calendar size={14} color={C.amber} strokeWidth={2} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.hint}>{which === 'from' ? 'From' : 'To'}</Text>
        <Text style={styles.label} numberOfLines={1}>
          {toLabel(value)}
        </Text>
      </View>
      <ChevronDown size={14} color={C.textMuted} strokeWidth={2} />
    </TouchableOpacity>
  );

  return (
    <View style={styles.bar}>
      {box('from', from)}
      <View style={styles.gap}>
        <View style={styles.gapLine} />
      </View>
      {box('to', to)}

      {picking && Platform.OS === 'android' && (
        <DateTimePicker
          value={toDate(picking === 'from' ? from : to)}
          mode="date"
          display="default"
          maximumDate={new Date()}
          onChange={onAndroid}
        />
      )}

      {Platform.OS === 'ios' && (
        <Modal
          transparent
          animationType="slide"
          visible={!!picking}
          onRequestClose={() => setPicking(null)}>
          <View style={styles.overlay}>
            <View style={styles.sheet}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>
                  Select {picking === 'from' ? 'Start' : 'End'} Date
                </Text>
                <TouchableOpacity onPress={() => setPicking(null)}>
                  <X size={20} color={C.textSub} strokeWidth={2} />
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={iosTemp}
                mode="date"
                display="spinner"
                maximumDate={new Date()}
                onChange={(_e, d) => d && setIosTemp(d)}
                style={styles.full}
              />
              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.cancel}
                  onPress={() => setPicking(null)}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.confirm}
                  onPress={() => {
                    if (picking) {
                      apply(picking, iosTemp);
                    }
                    setPicking(null);
                  }}>
                  <Text style={styles.confirmText}>Confirm</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
};

export default DateRangeBar;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  full: { width: '100%' },
  bar: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  dateBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: C.border,
    gap: 8,
  },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: C.accentSoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  hint: {
    color: C.textMuted,
    fontSize: 9,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  label: { color: C.text, fontSize: 12, fontWeight: '700', marginTop: -1 },
  gap: { paddingHorizontal: 8, justifyContent: 'center', alignItems: 'center' },
  gapLine: { width: 8, height: 2, backgroundColor: C.textMuted, borderRadius: 1 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingBottom: 36,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 20,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    marginBottom: 4,
  },
  sheetTitle: { color: C.text, fontSize: 15, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancel: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
  },
  cancelText: { color: C.textSub, fontWeight: '600', fontSize: 14 },
  confirm: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: C.accent,
  },
  confirmText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
