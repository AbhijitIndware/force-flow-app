import {useCallback} from 'react';
import {useFocusEffect} from '@react-navigation/native';
import {acquireSecureScreen} from '../utils/deviceSecurity';

/**
 * Blocks screenshots, screen recording and the recent-apps preview while the
 * calling screen is focused (Android). For screens with passwords, OTPs or
 * personal data: login, forgot password, profile, PAN / GST forms. Every other
 * screen keeps screenshots.
 */
export function useSecureScreen() {
  useFocusEffect(useCallback(() => acquireSecureScreen(), []));
}
