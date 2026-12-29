import React, {useState} from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import {OutstationHint} from '../../../../types/baseType';
import {useMarkOutstationMutation} from '../../../../features/base/base-api';
import {getCurrentLocation} from '../../../../utils/utils';
import {
  getSafeServerMessage,
  getUserFacingError,
} from '../../../../utils/errorMessage';

/**
 * Asked at Start PJP (7.5.0): a required Yes / No, nothing pre-selected.
 * `value` is null until answered; Start PJP must wait for an answer.
 * The far-stores hint comes from the server (outstation_hint) and is shown
 * in bold above the question.
 */
export const OutstationQuestion: React.FC<{
  value: boolean | null;
  onChange: (value: boolean) => void;
  hint?: OutstationHint | null;
  disabled?: boolean;
}> = ({value, onChange, hint, disabled}) => (
  <View style={styles.card}>
    {hint?.message ? (
      <View style={styles.hintRow}>
        <Ionicons name="navigate" size={14} color="#B45309" />
        <Text style={styles.hintText}>{hint.message}</Text>
      </View>
    ) : null}
    <Text style={styles.question}>
      Is this an outstation trip? Will you stay away from home tonight?
    </Text>
    <View style={styles.choices}>
      <Choice
        label="Yes, outstation"
        icon="moon"
        selected={value === true}
        disabled={disabled}
        onPress={() => onChange(true)}
      />
      <Choice
        label="No, back home today"
        icon="home"
        selected={value === false}
        disabled={disabled}
        onPress={() => onChange(false)}
      />
    </View>
  </View>
);

const Choice: React.FC<{
  label: string;
  icon: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}> = ({label, icon, selected, disabled, onPress}) => (
  <TouchableOpacity
    style={[styles.choice, selected && styles.choiceSelected]}
    onPress={onPress}
    disabled={disabled}
    activeOpacity={0.85}
    accessibilityRole="radio"
    accessibilityState={{selected, disabled}}>
    <Ionicons name={icon} size={13} color={selected ? '#fff' : ACCENT} />
    {/* Always the whole label on one line: smaller rather than cut off
        (small phones, large phone font). */}
    <Text
      style={[styles.choiceText, selected && styles.choiceTextSelected]}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.8}>
      {label}
    </Text>
  </TouchableOpacity>
);

/** Toast shown when Start PJP is tapped before the question is answered. */
export const askOutstationFirst = () =>
  Toast.show({
    type: 'error',
    text1: 'Answer the outstation question first',
    text2: 'Will you stay away from home tonight?',
  });

/**
 * On a running PJP that was started as "back home today": lets the person
 * mark it as outstation until End PJP (server mark_outstation).
 */
export const MarkOutstationButton: React.FC<{
  pjp?: string;
  onDone?: () => void;
}> = ({pjp, onDone}) => {
  const [markOutstation] = useMarkOutstationMutation();
  const [busy, setBusy] = useState(false);
  if (!pjp) {return null;}

  const onPress = async () => {
    setBusy(true);
    try {
      // Location is extra information for the server's note; not required.
      const current_location = (await getCurrentLocation()) || undefined;
      const res = await markOutstation({pjp, current_location}).unwrap();
      const msg = getSafeServerMessage(res?.message?.message);
      if (res?.message?.status === 'success') {
        Toast.show({type: 'success', text1: msg ?? 'Marked as outstation'});
        onDone?.();
      } else {
        Toast.show({
          type: 'error',
          text1: msg ?? 'Could not mark as outstation',
        });
      }
    } catch (e) {
      Toast.show({type: 'error', text1: getUserFacingError(e)});
    } finally {
      setBusy(false);
    }
  };

  return (
    <TouchableOpacity
      style={styles.markButton}
      onPress={onPress}
      disabled={busy}
      activeOpacity={0.85}>
      {busy ? (
        <ActivityIndicator size="small" color={ACCENT} />
      ) : (
        <Ionicons name="moon" size={15} color={ACCENT} />
      )}
      <Text style={styles.markText}>Staying out tonight? Mark as outstation</Text>
    </TouchableOpacity>
  );
};

const ACCENT = '#4f46e5';

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#FFFBEB',
    borderRadius: 8,
    padding: 8,
    marginBottom: 10,
  },
  hintText: {flex: 1, color: '#92400E', fontSize: 13, fontWeight: '700'},
  question: {color: '#1f2937', fontSize: 13, fontWeight: '600'},
  choices: {flexDirection: 'row', gap: 8, marginTop: 10},
  choice: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: ACCENT,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  choiceSelected: {backgroundColor: ACCENT},
  // flexShrink lets adjustsFontSizeToFit size the text to the button.
  choiceText: {color: ACCENT, fontSize: 12, fontWeight: '600', flexShrink: 1},
  choiceTextSelected: {color: '#fff'},
  markButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: ACCENT,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 10,
    marginBottom: 10,
    backgroundColor: '#EEF2FF',
  },
  markText: {color: ACCENT, fontSize: 13, fontWeight: '600'},
});
