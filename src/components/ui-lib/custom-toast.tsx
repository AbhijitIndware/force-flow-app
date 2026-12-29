// CustomToast.tsx
import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import Toast, {ToastConfigParams} from 'react-native-toast-message';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {Fonts} from '../../constants';

type Tone = {icon: string; color: string; bg: string};

const TONES: Record<string, Tone> = {
  success: {icon: 'checkmark-circle', color: '#15803D', bg: '#F0FDF4'},
  error: {icon: 'close-circle', color: '#B91C1C', bg: '#FEF2F2'},
  warning: {icon: 'alert-circle', color: '#B45309', bg: '#FFFBEB'},
  info: {icon: 'information-circle', color: '#1D4ED8', bg: '#EFF6FF'},
};

// A card that shows the whole message (server messages can run to a few
// lines), with an icon for its tone. Tap to close.
const ToastCard = ({type, text1, text2, onPress}: ToastConfigParams<any>) => {
  const tone = TONES[type] ?? TONES.info;
  return (
    <Pressable
      onPress={() => {
        onPress?.();
        Toast.hide();
      }}
      style={[styles.card, {backgroundColor: tone.bg, borderColor: tone.color}]}>
      <Ionicons
        name={tone.icon}
        size={22}
        color={tone.color}
        style={styles.icon}
      />
      <View style={styles.body}>
        {text1 ? (
          <Text style={[styles.text1, {color: tone.color}]} numberOfLines={8}>
            {text1}
          </Text>
        ) : null}
        {text2 ? (
          <Text style={styles.text2} numberOfLines={6}>
            {text2}
          </Text>
        ) : null}
      </View>
      <Ionicons name="close" size={16} color="#94A3B8" style={styles.close} />
    </Pressable>
  );
};

export const toastConfig = {
  success: (props: ToastConfigParams<any>) => <ToastCard {...props} />,
  error: (props: ToastConfigParams<any>) => <ToastCard {...props} />,
  warning: (props: ToastConfigParams<any>) => <ToastCard {...props} />,
  info: (props: ToastConfigParams<any>) => <ToastCard {...props} />,
};

// Gap between the status bar (or notch / punch-hole) and a top toast, in dp.
const TOP_GAP = 16;

/**
 * The app's one <Toast>: every top message starts below the status bar, using
 * the safe-area top inset (not a fixed value), plus TOP_GAP. Must be inside
 * SafeAreaProvider.
 */
export const AppToast = () => {
  const insets = useSafeAreaInsets();
  return <Toast config={toastConfig} topOffset={insets.top + TOP_GAP} />;
};

// Long messages need longer to read: about 4 s, plus 1 s per 60 letters,
// up to 10 s. A call that sets its own visibilityTime keeps it.
const showToast = Toast.show;
Toast.show = params => {
  const length = `${params.text1 ?? ''} ${params.text2 ?? ''}`.length;
  showToast({
    visibilityTime: Math.min(10000, 4000 + Math.floor(length / 60) * 1000),
    ...params,
  });
};

const styles = StyleSheet.create({
  card: {
    width: '92%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 12,
    borderWidth: 1,
    borderLeftWidth: 5,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 10,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 3},
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 6,
  },
  icon: {marginRight: 10},
  body: {flex: 1},
  text1: {
    fontFamily: Fonts.semiBold,
    fontSize: 13,
    lineHeight: 19,
  },
  text2: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: '#334155',
    marginTop: 2,
  },
  close: {marginLeft: 8, marginTop: 2},
});
