/* eslint-disable react-native/no-inline-styles */
import {
  Alert,
  AppState,
  Image,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Dimensions,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import {useSecureScreen} from '../../hooks/useSecureScreen';
import React, {useState} from 'react';
import {flexCol, flexRow} from '../../utils/styles';
import {Colors} from '../../utils/colors';
import {Fonts} from '../../constants';
import {Size} from '../../utils/fontSize';
import Input from '@rneui/themed/dist/Input';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {
  Eye,
  EyeOff,
  Lock,
  LogIn,
  UserRound,
  BookOpen,
  AlertCircle,
} from 'lucide-react-native';
import {useLoginMutation} from '../../features/auth/auth';
import {saveSecureSession} from '../../utils/secureStorage';
import {configureCheckoutWatch} from '../../utils/checkoutWatch';
import {useRegisterFcmTokenMutation} from '../../features/fcm/fccm-api';
import {getFcmToken} from '../../utils/fcm';
import Toast from 'react-native-toast-message';
import {useFormik} from 'formik';
import {loginSchema} from '../../types/schema';
import {APP_VERSION} from '../../utils/utils';
import {
  getUserFacingError,
  getSafeServerMessage,
} from '../../utils/errorMessage';
import {
  isLockedOutPayload,
  getRetryAfterSeconds,
  isPastedInput,
} from '../../utils/security';
import {useEffect} from 'react';
import {checkDevice, exitApp, onScreenOverlay} from '../../utils/deviceSecurity';
import {getDeviceId, getDeviceLabel, getDeviceOs} from '../../utils/deviceId';
import {MainNavigationStackParamList} from '../../types/Navigation';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
const {width} = Dimensions.get('window');

let initial = {usr: '', pwd: ''};

type NavigationProp = NativeStackNavigationProp<
  MainNavigationStackParamList,
  'LoginScreen'
>;

const formatLockoutTime = (totalSeconds: number): string => {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins > 0) {
    return `${mins}m ${secs}s`;
  }
  return `${secs}s`;
};

const LoginScreen = ({navigation}: {navigation: NavigationProp}) => {
  useSecureScreen();
  // reset: RTK Query keeps a mutation's arguments, the password among them,
  // in the store until reset (security retest A16).
  const [login, {isLoading, reset: resetLogin}] = useLoginMutation();
  const [registerFcmToken] = useRegisterFcmTokenMutation();
  const [secureText, setSecureText] = useState(true);
  const [lockoutSeconds, setLockoutSeconds] = useState<number | null>(null);
  const [lockoutReason, setLockoutReason] = useState<string | null>(null);

  useEffect(() => {
    if (!lockoutSeconds || lockoutSeconds <= 0) {
      setLockoutReason(null);
      return;
    }
    const timer = setInterval(() => {
      setLockoutSeconds(prev => {
        if (!prev || prev <= 1) {
          clearInterval(timer);
          setLockoutReason(null);
          return null;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  // Form handling & validation using formik & yup schemas
  const {
    values,
    errors,
    touched,
    handleChange,
    handleBlur,
    handleSubmit,
    setFieldValue,
    setFieldTouched,
  } = useFormik({
      initialValues: initial,
      validationSchema: loginSchema,
      validateOnChange: true,
      validateOnBlur: false,
      onSubmit: async (value, action) => {
        // Rooted / hooked / debugged phone: no login (A1). Checked here too,
        // because Frida can attach after the app has started.
        const device = await checkDevice();
        if (device.compromised) {
          clearPassword();
          Alert.alert(
            'Device not supported',
            `ForceFlow cannot run on this device (${device.reasons.join(
              ', ',
            )}). This protects your account and the company's data.`,
            [{text: 'Close', onPress: exitApp}],
            {cancelable: false},
          );
          return;
        }
        try {
          const payload = {
            usr: value.usr.trim(),
            pwd: value.pwd,
            app_version: APP_VERSION,
            // This phone, so the server can sign it out on its own (A11).
            device_id: getDeviceId(),
            device_label: getDeviceLabel(),
            device_os: getDeviceOs(),
          };
          let res = await login({data: payload}).unwrap();
          if (res?.message?.success) {
            const m = res.message;
            // Only the key, secret and a few profile fields, in the secure
            // Keychain. No session id and no cookies (A12): the reply's
            // `cookies` block is ignored.
            await saveSecureSession({
              emp_id: m.employee?.id,
              api_key: m.api_credentials?.api_key,
              api_secret: m.api_credentials?.api_secret,
              zone: m.employee?.zone,
              designation: m.employee?.designation,
              user: m.user ?? null,
            });
            // The auto check-out service signs its calls the same way.
            configureCheckoutWatch();
            Toast.show({
              type: 'success',
              text1: getSafeServerMessage(res?.message?.message) ?? 'Success',
              position: 'top',
            });
            action.resetForm();

            const fcmToken = await getFcmToken();
            if (fcmToken) {
              const deviceOs = Platform.OS === 'ios' ? 'iOS' : 'Android';
              registerFcmToken({fcm_token: fcmToken, device_os: deviceOs});
            }
          } else {
            if (isLockedOutPayload(res?.message)) {
              const secs = getRetryAfterSeconds(res) ?? 300;
              const reason =
                getSafeServerMessage(res?.message?.message) ??
                `Your account has been locked due to multiple failed login attempts. Try again in ${formatLockoutTime(
                  secs,
                )}.`;
              setLockoutSeconds(secs);
              setLockoutReason(reason);
              Toast.show({
                type: 'error',
                text1: 'Account Locked Out',
                text2: reason,
                position: 'top',
                visibilityTime: 6000,
              });
            } else {
              Toast.show({
                type: 'error',
                text1: getSafeServerMessage(res?.message?.message) ?? 'Error',
                position: 'top',
                visibilityTime: 6000,
              });
            }
          }
        } catch (error: any) {
          if (isLockedOutPayload(error?.data)) {
            const secs = getRetryAfterSeconds(error) ?? 300;
            const reason =
              getSafeServerMessage(error?.data?.message?.message) ??
              `Your account has been locked due to multiple failed login attempts. Try again in ${formatLockoutTime(
                secs,
              )}.`;
            setLockoutSeconds(secs);
            setLockoutReason(reason);
            Toast.show({
              type: 'error',
              text1: 'Account Locked Out',
              text2: reason,
              position: 'top',
              visibilityTime: 6000,
            });
          } else if (error?.status === 429) {
            const secs = getRetryAfterSeconds(error) ?? 60;
            const reason = `Too many requests sent from your device. Please wait ${formatLockoutTime(
              secs,
            )} before trying again.`;
            setLockoutSeconds(secs);
            setLockoutReason(reason);
            Toast.show({
              type: 'error',
              text1: 'Rate Limit Exceeded',
              text2: reason,
              position: 'top',
              visibilityTime: 6000,
            });
          } else {
            Toast.show({
              type: 'error',
              text1: getUserFacingError(error, 'Internal Server Error'),
              text2: 'Please try again later.',
              position: 'top',
              visibilityTime: 6000,
            });
          }
        } finally {
          // Not left on the screen or in the store, whatever the answer (A16).
          clearPassword();
          resetLogin();
        }
      },
    });

  // The password field emptied and masked again.
  function clearPassword() {
    setFieldValue('pwd', '', false);
    setFieldTouched('pwd', false, false);
    setSecureText(true);
  }

  // Going to the background (recent apps, home): no password left on the
  // screen (A2).
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') clearPassword();
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Another app drawing over this screen: its taps are ignored (A2); say why.
  useEffect(
    () =>
      onScreenOverlay(() =>
        Toast.show({
          type: 'warning',
          text1: 'Another app is drawing over ForceFlow',
          text2:
            'For your safety, taps are ignored while it is on screen. Close the other app (chat bubble, screen filter, overlay) and try again.',
          position: 'top',
        }),
      ),
    [],
  );

  return (
    <SafeAreaView
      style={[
        flexCol,
        {
          flex: 1,
          backgroundColor: Colors.lightBg,
        },
      ]}>
      <ScrollView
        nestedScrollEnabled={true}
        contentContainerStyle={{flexGrow: 1}}>
        <View style={styles.header}>
          <Image
            source={require('../../assets/images/softsence-logo-login.png')}
            resizeMode="contain"
            style={styles.logoImage}
          />
        </View>
        <View style={styles.LoginBody}>
          <Text
            style={{
              fontFamily: Fonts.bold,
              fontSize: Size.lg,
              width: '100%',
              textAlign: 'center',
              color: Colors.white,
              padding: 0,
              margin: 0,
              lineHeight: 35,
            }}>
            Welcome
          </Text>
          <Text
            style={{
              fontFamily: Fonts.light,
              fontSize: Size.md,
              width: '100%',
              textAlign: 'center',
              color: Colors.white,
            }}>
            Enter credentials to Login
          </Text>
          <View style={{paddingTop: 20}}>
            <Input
              style={styles.inputBox}
              inputStyle={{paddingTop: 15}}
              labelStyle={{color: Colors.white}}
              placeholderTextColor="#FFC691"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="username"
              textContentType="username"
              inputContainerStyle={{
                borderBottomWidth: 0,
                backgroundColor: Colors.Orangelight,
                paddingHorizontal: 10,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                margin: 0,
              }}
              value={values.usr}
              onChangeText={handleChange('usr')}
              onBlur={handleBlur('usr')}
              errorStyle={{
                color: Colors.white,
                marginBottom: 10,
              }}
              errorMessage={touched.usr && errors.usr ? errors.usr : ''}
              placeholder="Enter User ID"
              leftIcon={<UserRound color={Colors.white} size={18} />}
            />
            <Input
              secureTextEntry={secureText}
              // Shown with the eye icon: still no keyboard learning or
              // suggestions (A14).
              keyboardType={
                !secureText && Platform.OS === 'android'
                  ? 'visible-password'
                  : 'default'
              }
              spellCheck={false}
              contextMenuHidden={true}
              autoCorrect={false}
              autoComplete="off"
              importantForAutofill="no"
              style={styles.inputBox}
              inputStyle={{paddingTop: 15}}
              labelStyle={{color: Colors.white}}
              placeholderTextColor="#FFC691"
              inputContainerStyle={{
                borderBottomWidth: 0,
                backgroundColor: Colors.Orangelight,
                paddingHorizontal: 10,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
              }}
              value={values.pwd}
              onChangeText={text => {
                if (!isPastedInput(values.pwd, text)) {
                  handleChange('pwd')(text);
                }
              }}
              onBlur={handleBlur('pwd')}
              errorMessage={touched.pwd && errors.pwd ? errors.pwd : ''}
              errorStyle={{
                color: Colors.white,
                marginBottom: 10,
              }}
              placeholder="Enter Password"
              leftIcon={<Lock color={Colors.white} size={18} />}
              rightIcon={
                <TouchableOpacity onPress={() => setSecureText(prev => !prev)}>
                  {secureText ? (
                    <EyeOff color={Colors.white} size={18} />
                  ) : (
                    <Eye color={Colors.white} size={18} />
                  )}
                </TouchableOpacity>
              }
            />
            {!!lockoutSeconds && (
              <View
                style={{
                  backgroundColor: 'rgba(255, 235, 235, 0.96)',
                  borderColor: '#FF4D4D',
                  borderWidth: 1,
                  borderRadius: 14,
                  padding: 12,
                  marginBottom: 15,
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: 10,
                }}>
                <AlertCircle color="#D32F2F" size={20} style={{marginTop: 2}} />
                <View style={{flex: 1}}>
                  <Text
                    style={{
                      fontFamily: Fonts.bold,
                      fontSize: Size.sm,
                      color: '#D32F2F',
                      marginBottom: 3,
                    }}>
                    Account Temporarily Locked
                  </Text>
                  <Text
                    style={{
                      fontFamily: Fonts.regular,
                      fontSize: Size.xs,
                      color: '#333333',
                      lineHeight: 18,
                    }}>
                    {lockoutReason ||
                      `Your account has been locked due to multiple failed login attempts. Please wait ${formatLockoutTime(
                        lockoutSeconds,
                      )} before trying again.`}
                  </Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              style={{
                alignSelf: 'flex-end',
                paddingRight: 10,
                marginBottom: 15,
                marginTop: -5,
              }}
              onPress={() =>
                navigation.navigate('ForgotPasswordScreen' as any)
              }>
              <Text
                style={{
                  fontFamily: Fonts.medium,
                  fontSize: Size.xs,
                  color: Colors.white,
                  textDecorationLine: 'underline',
                }}>
                Forgot Password?
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.checkinButton,
                (isLoading || !!lockoutSeconds) && {opacity: 0.7},
              ]}
              onPress={() => handleSubmit()}
              disabled={isLoading || !!lockoutSeconds}>
              {isLoading ? (
                <ActivityIndicator size="small" color={Colors.white} />
              ) : lockoutSeconds ? (
                <Text style={styles.checkinButtonText}>
                  Locked ({formatLockoutTime(lockoutSeconds)})
                </Text>
              ) : (
                <View style={[flexRow, {gap: 10}]}>
                  <LogIn strokeWidth={1.4} color={Colors.white} />
                  <Text style={styles.checkinButtonText}>Login</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.manualLink}
            onPress={() => navigation.navigate('UserManualScreen')}>
            <BookOpen strokeWidth={1.8} color={Colors.orange} size={16} />
            <Text style={styles.manualLinkText}>Check the user manual</Text>
            <Ionicons
              name="chevron-forward-outline"
              size={16}
              color={Colors.orange}
            />
          </TouchableOpacity>
          <View style={styles.poweredRow}>
            <Text style={styles.poweredText}>Powered by</Text>
            <Image
              source={require('../../assets/images/brand.png')}
              resizeMode="contain"
              style={styles.footerLogoImage}
            />
          </View>
          <Text
            style={{
              fontFamily: Fonts.regular,
              fontSize: Size.sm,
              color: Colors.darkGray,
              textAlign: 'center',
              marginTop: 20,
            }}>
            App Version:{' '}
            <Text style={{fontFamily: Fonts.bold, color: Colors.darkGray}}>
              {APP_VERSION}
            </Text>
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default LoginScreen;

const styles = StyleSheet.create({
  header: {
    backgroundColor: Colors.white,
    minHeight: 270,
    width: '100%',
    paddingHorizontal: 20,
    borderBottomRightRadius: 40,
    borderBottomLeftRadius: 40,
    position: 'relative',
    zIndex: 1,
    // iOS Shadow
    shadowColor: '#979797',
    shadowOffset: {width: 0, height: 6},
    shadowOpacity: 0.1,
    shadowRadius: 6,

    // Android Shadow
    elevation: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoImage: {
    width: width * 0.8,
    height: 150,
    marginBottom: 10,
  },
  footer: {
    minHeight: 150,
    width: '100%',
    paddingHorizontal: 20,
    zIndex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 10,
    marginTop: 20,
  },
  footerLogoImage: {
    width: width * 0.3,
    height: 40,
  },
  // "Powered by [logo]" on one line, centred together.
  poweredRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  poweredText: {
    fontFamily: Fonts.regular,
    fontSize: 11,
    color: '#8a8a8a',
  },
  manualLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.white,
    borderRadius: 50,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#FFE3C7',
  },
  manualLinkText: {
    fontFamily: Fonts.medium,
    fontSize: Size.xs,
    color: Colors.darkButton,
  },
  LoginBody: {
    backgroundColor: Colors.orange,
    margin: 'auto',
    width: '90%',
    position: 'relative',
    marginTop: -80,
    zIndex: 1,
    minHeight: 400,
    borderRadius: 30,
    padding: 20,
    justifyContent: 'center',
    // flex: 1,
  },
  inputBox: {
    color: Colors.white,
    fontFamily: Fonts.light,
    fontSize: Size.sm,
    borderBottomWidth: 0,
    margin: 0,
  },
  checkinButton: {
    display: 'flex',
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    backgroundColor: Colors.darkButton,
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 18,
    gap: 5,
    zIndex: 1,
    width: '93%',
    margin: 'auto',
  },
  checkinButtonText: {
    fontFamily: Fonts.medium,
    fontSize: Size.sm,
    color: Colors.white,
    lineHeight: 22,
  },
});
