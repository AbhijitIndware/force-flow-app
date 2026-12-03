import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { BookOpen } from 'lucide-react-native';
import { Colors } from '../../../utils/colors';
import { Fonts } from '../../../constants';
import { Size } from '../../../utils/fontSize';

// "Need help?" + "Check the user manual", the same block on every Home
// (SO / ISR / ASM / RSM, promoter, Team Leader, distributor).
export const NeedHelp: React.FC<{ navigation: any }> = ({ navigation }) => (
  <View style={styles.container}>
    <Text style={styles.heading}>Need help?</Text>
    <View style={styles.card}>
      <TouchableOpacity
        style={styles.link}
        onPress={() => navigation.navigate('UserManualScreen')}>
        <View style={styles.iconBox}>
          <BookOpen strokeWidth={1.8} color={Colors.white} size={18} />
        </View>
        <Text style={styles.linkText}>Check the user manual</Text>
        <View style={styles.arrowBox}>
          <Ionicons
            name="chevron-forward-outline"
            size={12}
            color={Colors.darkButton}
          />
        </View>
      </TouchableOpacity>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.transparent,
    position: 'relative',
    paddingTop: 10,
  },
  heading: {
    fontFamily: Fonts.semiBold,
    fontSize: Size.sm,
    color: Colors.darkButton,
    paddingHorizontal: 20,
  },
  card: {
    backgroundColor: Colors.white,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingRight: 10,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.Orangelight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkText: {
    color: Colors.darkButton,
    fontSize: Size.xs,
    fontFamily: Fonts.medium,
    lineHeight: 18,
  },
  arrowBox: {
    width: 20,
    height: 20,
    backgroundColor: '#F0F2F6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 100,
  },
});
