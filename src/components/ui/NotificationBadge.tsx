import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '../../utils/colors';

// The unread count on the bell: a circle for 1 digit, a pill for 2 digits and
// "99+". The badge sits absolutely inside the narrow bell, which would cap its
// width and wrap "99+" onto two lines, so the width is set from the text.
const WIDTH: Record<number, number> = { 1: 18, 2: 22, 3: 28 };

const NotificationBadge: React.FC<{ count?: number }> = ({ count = 0 }) => {
  const label = count > 99 ? '99+' : String(count);
  return (
    <View style={[styles.badge, { width: WIDTH[label.length] ?? 28 }]}>
      <Text
        style={[styles.text, label.length === 3 && styles.textSmall]}
        numberOfLines={1}
        allowFontScaling={false}>
        {label}
      </Text>
    </View>
  );
};

export default NotificationBadge;

const styles = StyleSheet.create({
  badge: {
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.orange,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    zIndex: 1,
    right: -6,
    top: -4,
  },
  text: {
    color: Colors.white,
    fontSize: 10,
    lineHeight: 12,
    includeFontPadding: false,
    textAlign: 'center',
  },
  textSmall: { fontSize: 9 },
});
