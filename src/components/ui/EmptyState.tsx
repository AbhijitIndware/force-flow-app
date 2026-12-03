import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
  useWindowDimensions,
} from 'react-native';
import { Inbox, LucideIcon } from 'lucide-react-native';
import { Fonts } from '../../constants';

// "Nothing here" for an empty list: a small grey icon and one line, centred
// both ways in the space it is given, wrapping evenly. The same look on every
// list. Not for empty field values in a form or a detail card.

type Props = {
  message: string;
  icon?: LucideIcon;
  /** Inside a card or a modal: a smaller block instead of ~40% of the screen. */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
};

const EmptyState: React.FC<Props> = ({
  message,
  icon: Icon = Inbox,
  compact = false,
  style,
}) => {
  const { height } = useWindowDimensions();
  return (
    <View
      style={[
        styles.wrap,
        { minHeight: compact ? 120 : Math.round(height * 0.4) },
        style,
      ]}>
      <Icon size={compact ? 22 : 28} color="#B0B7C3" strokeWidth={1.5} />
      <Text style={styles.text}>{message}</Text>
    </View>
  );
};

export default EmptyState;

const styles = StyleSheet.create({
  wrap: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    gap: 8,
  },
  text: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: '#828282',
    textAlign: 'center',
  },
});
