import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,
  Modal,
  Linking,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../services/api';
import { getSafeHeaderPaddingTop } from '../../constants/responsive';
import {
  AuthBrandLockup,
  AuthCanvasBackground,
  GoogleAuthButton,
  InsetAuthField,
  PrimaryAuthButton,
  useAuthLayoutMetrics,
} from './AuthShared';

type LoginErrorType =
  | 'EMAIL_NOT_FOUND'
  | 'WRONG_PASSWORD'
  | 'ACCOUNT_LOCKED_TEMPORARY'
  | 'ACCOUNT_BLOCKED'
  | 'SERVER_ERROR'
  | null;

interface LoginScreenProps {
  onNavigateToSignup: () => void;
  onNavigateToForgotPassword?: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PLANE_ASPECT_RATIO = 374 / 113;

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onNavigateToSignup,
  onNavigateToForgotPassword,
}) => {
  const { login, loginWithGoogle } = useAuth();
  const insets = useSafeAreaInsets();
  const { width, stableHeight, isCompact, formMaxWidth } = useAuthLayoutMetrics();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [errorType, setErrorType] = useState<LoginErrorType>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [emailErrorText, setEmailErrorText] = useState('');
  const [passwordErrorText, setPasswordErrorText] = useState('');
  const [showBlockedModal, setShowBlockedModal] = useState(false);

  // In-app Forgot Password modal state (used when parent doesn't pass custom handler)
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetStep, setResetStep] = useState<'email' | 'confirm'>('email');
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');

  const [bannerScale] = useState(() => new Animated.Value(1));
  const [emailShakeAnim] = useState(() => new Animated.Value(0));
  const [passwordShakeAnim] = useState(() => new Animated.Value(0));
  const [generalShakeAnim] = useState(() => new Animated.Value(0));

  const triggerShake = (anim: Animated.Value) => {
    anim.setValue(0);
    Animated.sequence([
      Animated.timing(anim, { toValue: -8, duration: 55, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 8, duration: 55, useNativeDriver: true }),
      Animated.timing(anim, { toValue: -6, duration: 55, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 6, duration: 55, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
  };

  const showBannerAnimation = () => {
    bannerScale.setValue(0.96);
    Animated.spring(bannerScale, {
      toValue: 1,
      friction: 6,
      tension: 50,
      useNativeDriver: true,
    }).start();
  };

  const clearError = () => {
    setErrorType(null);
    setErrorMessage('');
    setEmailErrorText('');
    setPasswordErrorText('');
  };

  const handleLogin = async () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail && !password) {
      setErrorType('SERVER_ERROR');
      setErrorMessage('Please enter both your email address and password.');
      setEmailErrorText('Email address is required.');
      setPasswordErrorText('Password is required.');
      triggerShake(generalShakeAnim);
      showBannerAnimation();
      return;
    }

    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setErrorType('EMAIL_NOT_FOUND');
      setErrorMessage('Please enter a valid registered email address.');
      setEmailErrorText('Enter a valid email address (e.g. name@example.com).');
      setPasswordErrorText('');
      triggerShake(emailShakeAnim);
      showBannerAnimation();
      return;
    }

    if (!password) {
      setErrorType('WRONG_PASSWORD');
      setErrorMessage('Please enter your password.');
      setEmailErrorText('');
      setPasswordErrorText('Password is required.');
      triggerShake(passwordShakeAnim);
      showBannerAnimation();
      return;
    }

    clearError();
    setLoading(true);
    const res = await login(trimmedEmail, password);

    if (!res.success) {
      setLoading(false);
      const code = (res.errorCode || res?.errors?.error_code || '').toUpperCase();
      const msg = res.message || 'Login failed. Please check your credentials.';

      if (
        code === 'EMAIL_NOT_FOUND' ||
        msg.toLowerCase().includes('no account found') ||
        msg.toLowerCase().includes('email address')
      ) {
        setErrorType('EMAIL_NOT_FOUND');
        setErrorMessage(msg);
        setEmailErrorText('No account found with this email.');
        setPasswordErrorText('');
        triggerShake(emailShakeAnim);
        showBannerAnimation();
      } else if (code === 'ACCOUNT_BLOCKED' || msg.toLowerCase().includes('suspended')) {
        setShowBlockedModal(true);
      } else if (
        code === 'ACCOUNT_LOCKED_TEMPORARY' ||
        msg.toLowerCase().includes('locked for 1 hour') ||
        msg.toLowerCase().includes('3 times') ||
        msg.toLowerCase().includes('temporarily blocked')
      ) {
        setErrorType('ACCOUNT_LOCKED_TEMPORARY');
        setErrorMessage(msg);
        setEmailErrorText('');
        setPasswordErrorText('Account temporarily locked. Try again later.');
        triggerShake(passwordShakeAnim);
        showBannerAnimation();
      } else if (
        code === 'WRONG_PASSWORD' ||
        msg.toLowerCase().includes('incorrect password') ||
        msg.toLowerCase().includes('attempt') ||
        msg.toLowerCase().includes('password')
      ) {
        setErrorType('WRONG_PASSWORD');
        setErrorMessage(msg);
        setEmailErrorText('');
        setPasswordErrorText("Password doesn't match. Please try again.");
        triggerShake(passwordShakeAnim);
        showBannerAnimation();
      } else {
        setErrorType('SERVER_ERROR');
        setErrorMessage(msg);
        setEmailErrorText('');
        setPasswordErrorText('');
        triggerShake(generalShakeAnim);
        showBannerAnimation();
      }
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    clearError();
    const res = await loginWithGoogle();
    setGoogleLoading(false);
    if (!res.success) {
      setErrorType('SERVER_ERROR');
      setErrorMessage(res.message || 'Google sign-in was cancelled or failed.');
      showBannerAnimation();
    }
  };

  const openForgotPassword = () => {
    if (onNavigateToForgotPassword) {
      onNavigateToForgotPassword();
      return;
    }
    setResetEmail(email.trim());
    setResetOtp('');
    setResetNewPassword('');
    setResetError('');
    setResetStep('email');
    setShowForgotModal(true);
  };

  const handleRequestResetOtp = async () => {
    const cleanEmail = resetEmail.trim().toLowerCase();
    if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
      setResetError('Please enter a valid registered email address.');
      return;
    }
    setResetLoading(true);
    setResetError('');
    const res = await apiFetch('/api/auth/request-otp/', {
      method: 'POST',
      body: JSON.stringify({
        email: cleanEmail,
        purpose: 'password_reset',
      }),
    });
    setResetLoading(false);
    if (res.success) {
      setResetStep('confirm');
    } else {
      setResetError(res.message || 'Could not send reset code.');
    }
  };

  const handleConfirmResetPassword = async () => {
    if (resetOtp.trim().length !== 6) {
      setResetError('Enter the 6-digit verification code sent to your email.');
      return;
    }
    if (resetNewPassword.length < 8) {
      setResetError('New password must be at least 8 characters.');
      return;
    }
    setResetLoading(true);
    setResetError('');
    const res = await apiFetch('/api/auth/reset-password/', {
      method: 'POST',
      body: JSON.stringify({
        email: resetEmail.trim().toLowerCase(),
        otp: resetOtp.trim(),
        new_password: resetNewPassword,
      }),
    });
    setResetLoading(false);
    if (res.success) {
      setShowForgotModal(false);
      setEmail(resetEmail.trim().toLowerCase());
      setPassword('');
      Alert.alert(
        'Password Updated',
        'Your password has been reset. You can now sign in.'
      );
    } else {
      setResetError(res.message || 'Unable to reset password. Check your OTP.');
    }
  };

  const topPad = getSafeHeaderPaddingTop(insets.top);
  const bottomPad = Math.max(insets.bottom, isCompact ? 14 : 20);
  const horizontalPad = width < 350 ? 14 : 18;
  const topSkyOffset = isCompact
    ? 2
    : Math.round(Math.min(Math.max((stableHeight - 720) * 0.12, 8), 22));
  const planeWidth = Math.round(
    Math.min(width * (isCompact ? 0.42 : 0.52), isCompact ? 152 : 208)
  );
  const planeHeight = Math.round(planeWidth / PLANE_ASPECT_RATIO);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <AuthCanvasBackground />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flexOne}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: topPad,
              paddingBottom: bottomPad,
              paddingHorizontal: horizontalPad,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View
            style={[
              styles.innerColumn,
              { maxWidth: formMaxWidth, paddingTop: topSkyOffset },
            ]}
          >
            {/* Top Brand & Aviation Header (anchored higher in sky zone) */}
            <View style={styles.topHeroGroup}>
              <View style={styles.topHeaderBar}>
                <AuthBrandLockup size={isCompact ? 'sm' : 'md'} />
              </View>

              <View
                style={[
                  styles.heroSkyStrip,
                  isCompact && styles.heroSkyStripCompact,
                ]}
                pointerEvents="none"
              >
                <Image
                  source={require('../../../assets/images/splash-plane.png')}
                  style={{ width: planeWidth, height: planeHeight }}
                  resizeMode="contain"
                  fadeDuration={0}
                />
              </View>
            </View>

            {/* Lower Auth Card & Footer (anchored cleanly in lower screen) */}
            <View style={styles.bottomAuthGroup}>
              <View
                style={[
                  styles.authCard,
                  isCompact && styles.authCardCompact,
                ]}
              >
              <View style={styles.cardHeader}>
                <Text
                  style={[
                    styles.pageTitle,
                    isCompact && styles.pageTitleCompact,
                  ]}
                >
                  Welcome back
                </Text>
                <Text style={styles.pageSub}>
                  Sign in to manage flights, luggage & deliveries.
                </Text>
              </View>

              {!!errorMessage && (
                <Animated.View
                  style={[
                    styles.advancedErrorBanner,
                    errorType === 'EMAIL_NOT_FOUND'
                      ? styles.errorBannerAmber
                      : styles.errorBannerRed,
                    {
                      transform: [
                        { scale: bannerScale },
                        { translateX: generalShakeAnim },
                      ],
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.errorAccentStrip,
                      errorType === 'EMAIL_NOT_FOUND'
                        ? { backgroundColor: '#F59E0B' }
                        : { backgroundColor: '#EF4444' },
                    ]}
                  />
                  <View style={styles.errorInnerContent}>
                    <View
                      style={[
                        styles.errorIconWrap,
                        errorType === 'EMAIL_NOT_FOUND'
                          ? { backgroundColor: '#FEF3C7' }
                          : { backgroundColor: '#FEE2E2' },
                      ]}
                    >
                      <Ionicons
                        name={
                          errorType === 'EMAIL_NOT_FOUND'
                            ? 'person-remove'
                            : errorType === 'ACCOUNT_LOCKED_TEMPORARY'
                              ? 'shield-half'
                              : 'alert-circle'
                        }
                        size={17}
                        color={
                          errorType === 'EMAIL_NOT_FOUND'
                            ? '#D97706'
                            : '#DC2626'
                        }
                      />
                    </View>
                    <View style={styles.errorTextCol}>
                      <Text
                        style={[
                          styles.errorTitleText,
                          errorType === 'EMAIL_NOT_FOUND'
                            ? { color: '#B45309' }
                            : { color: '#991B1B' },
                        ]}
                      >
                        {errorType === 'EMAIL_NOT_FOUND'
                          ? 'Email not recognized'
                          : errorType === 'ACCOUNT_LOCKED_TEMPORARY'
                            ? 'Security Lockout (1 Hour)'
                            : errorType === 'WRONG_PASSWORD'
                              ? 'Incorrect password'
                              : 'Unable to sign in'}
                      </Text>
                      <Text style={styles.errorBodyText}>{errorMessage}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={clearError}
                      style={styles.errorDismissBtn}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                    >
                      <Ionicons name="close" size={17} color="#94A3B8" />
                    </TouchableOpacity>
                  </View>
                </Animated.View>
              )}

              <View style={styles.fieldsStack}>
                <InsetAuthField
                  label="Email address"
                  iconName="mail-outline"
                  placeholder="name@example.com"
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (emailErrorText) setEmailErrorText('');
                    if (errorMessage) setErrorMessage('');
                  }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  hasError={!!emailErrorText}
                  errorText={emailErrorText}
                  shakeAnim={emailShakeAnim}
                  compact={isCompact}
                />

                <InsetAuthField
                  label="Password"
                  labelRight={
                    <TouchableOpacity
                      onPress={openForgotPassword}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={styles.forgotText}>Forgot password?</Text>
                    </TouchableOpacity>
                  }
                  iconName="lock-closed-outline"
                  placeholder="Enter your password"
                  value={password}
                  onChangeText={(text) => {
                    setPassword(text);
                    if (passwordErrorText) setPasswordErrorText('');
                    if (errorMessage) setErrorMessage('');
                  }}
                  secureTextEntry={!showPassword}
                  autoComplete="password"
                  textContentType="password"
                  hasError={!!passwordErrorText}
                  errorText={passwordErrorText}
                  shakeAnim={passwordShakeAnim}
                  compact={isCompact}
                  rightElement={
                    <TouchableOpacity
                      onPress={() => setShowPassword((prev) => !prev)}
                      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                      style={styles.eyeBtn}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={19}
                        color="#647E8B"
                      />
                    </TouchableOpacity>
                  }
                />

                <TouchableOpacity
                  style={styles.rememberRow}
                  onPress={() => setRememberMe((prev) => !prev)}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.checkbox,
                      rememberMe && styles.checkboxActive,
                    ]}
                  >
                    {rememberMe && (
                      <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                    )}
                  </View>
                  <Text style={styles.rememberText}>
                    Keep me signed in on this device
                  </Text>
                </TouchableOpacity>

                <View style={styles.submitWrap}>
                  <PrimaryAuthButton
                    title="Sign In"
                    loading={loading}
                    compact={isCompact}
                    onPress={handleLogin}
                  />
                </View>
              </View>

              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or continue with</Text>
                <View style={styles.dividerLine} />
              </View>

              <GoogleAuthButton
                loading={googleLoading}
                disabled={loading}
                compact={isCompact}
                onPress={handleGoogleLogin}
              />
              </View>

              {/* Footer */}
              <View style={styles.footerBlock}>
                <View style={styles.footerRow}>
                  <Text style={styles.footerPrompt}>New to FlyoraGo? </Text>
                  <TouchableOpacity
                    onPress={onNavigateToSignup}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  >
                    <Text style={styles.footerLink}>Create Account</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Forgot Password Modal */}
      <Modal
        visible={showForgotModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowForgotModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.forgotCard}>
            <View style={styles.forgotHeader}>
              <View style={styles.forgotIconCircle}>
                <Ionicons name="key-outline" size={22} color="#089A8D" />
              </View>
              <TouchableOpacity
                onPress={() => setShowForgotModal(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.forgotTitle}>
              {resetStep === 'email' ? 'Reset password' : 'Enter reset code'}
            </Text>
            <Text style={styles.forgotSub}>
              {resetStep === 'email'
                ? 'Enter your registered email to receive a 6-digit verification code.'
                : `Enter the 6-digit code sent to ${resetEmail} and choose a new password.`}
            </Text>

            {!!resetError && (
              <View style={styles.resetErrorBox}>
                <Ionicons name="alert-circle" size={16} color="#DC2626" />
                <Text style={styles.resetErrorText}>{resetError}</Text>
              </View>
            )}

            {resetStep === 'email' ? (
              <View style={styles.forgotFields}>
                <InsetAuthField
                  label="Email address"
                  iconName="mail-outline"
                  placeholder="name@example.com"
                  value={resetEmail}
                  onChangeText={setResetEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoCorrect={false}
                />
                <PrimaryAuthButton
                  title="Send Verification Code"
                  loading={resetLoading}
                  onPress={handleRequestResetOtp}
                />
              </View>
            ) : (
              <View style={styles.forgotFields}>
                <InsetAuthField
                  label="6-digit code"
                  iconName="keypad-outline"
                  placeholder="123456"
                  value={resetOtp}
                  onChangeText={setResetOtp}
                  keyboardType="number-pad"
                  maxLength={6}
                />
                <InsetAuthField
                  label="New password"
                  iconName="lock-closed-outline"
                  placeholder="Minimum 8 characters"
                  value={resetNewPassword}
                  onChangeText={setResetNewPassword}
                  secureTextEntry
                />
                <PrimaryAuthButton
                  title="Update Password"
                  loading={resetLoading}
                  onPress={handleConfirmResetPassword}
                />
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Account Blocked Modal */}
      <Modal
        visible={showBlockedModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBlockedModal(false)}
      >
        <View style={styles.blockedModalOverlay}>
          <View style={styles.blockedModalCard}>
            <View style={styles.blockedModalTopStrip} />
            <View style={styles.blockedModalHeaderZone}>
              <View style={styles.blockedShieldPulseCircle}>
                <View style={styles.blockedShieldCore}>
                  <Ionicons name="shield-sharp" size={34} color="#DC2626" />
                </View>
              </View>
              <Text style={styles.blockedModalTitle}>Account Suspended</Text>
              <Text style={styles.blockedModalSub}>
                An administrator has restricted access to your account.
              </Text>
            </View>

            <View style={styles.blockedReasonCard}>
              <Ionicons name="information-circle" size={20} color="#DC2626" />
              <View style={styles.flexOne}>
                <Text style={styles.blockedReasonHeading}>
                  Why was my account blocked?
                </Text>
                <Text style={styles.blockedReasonText}>
                  Your account may have been suspended due to a security policy
                  violation, suspicious login activity, or pending identity
                  review.
                </Text>
              </View>
            </View>

            <View style={styles.blockedModalActions}>
              <TouchableOpacity
                style={styles.blockedDismissBtn}
                onPress={() => setShowBlockedModal(false)}
              >
                <Text style={styles.blockedDismissText}>Go Back</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.blockedSupportBtn}
                onPress={() => Linking.openURL('mailto:support@flyorago.com')}
              >
                <Ionicons name="mail" size={16} color="#FFFFFF" />
                <Text style={styles.blockedSupportText}>Contact Support</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FCFB',
    overflow: 'hidden',
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  innerColumn: {
    flexGrow: 1,
    width: '100%',
    justifyContent: 'flex-start',
  },
  topHeroGroup: {
    alignItems: 'center',
    marginBottom: 20,
  },
  bottomAuthGroup: {
    width: '100%',
  },
  topHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  heroSkyStrip: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
  },
  heroSkyStripCompact: {
    minHeight: 42,
  },
  authCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#DFEEEC',
    paddingHorizontal: 22,
    paddingVertical: 24,
    shadowColor: '#062738',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.07,
    shadowRadius: 24,
    elevation: 4,
  },
  authCardCompact: {
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 18,
  },
  cardHeader: {
    marginBottom: 18,
  },
  pageTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: '#062738',
    letterSpacing: -0.6,
    lineHeight: 30,
  },
  pageTitleCompact: {
    fontSize: 22,
    lineHeight: 26,
  },
  pageSub: {
    marginTop: 4,
    fontSize: 13.5,
    fontWeight: '500',
    color: '#5A7482',
    lineHeight: 19,
  },
  fieldsStack: {
    gap: 14,
  },
  eyeBtn: {
    padding: 4,
  },
  forgotText: {
    fontSize: 12.5,
    color: '#089A8D',
    fontWeight: '600',
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 2,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5.5,
    borderWidth: 1.5,
    borderColor: '#88C9C1',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: {
    backgroundColor: '#089A8D',
    borderColor: '#089A8D',
  },
  rememberText: {
    fontSize: 12.5,
    color: '#466170',
    fontWeight: '500',
  },
  submitWrap: {
    marginTop: 2,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E5EFEA',
  },
  dividerText: {
    fontSize: 12,
    color: '#7A919C',
    fontWeight: '600',
  },
  footerBlock: {
    alignItems: 'center',
    marginTop: 18,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerPrompt: {
    fontSize: 13.5,
    color: '#466170',
    fontWeight: '500',
  },
  footerLink: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#089A8D',
  },
  advancedErrorBanner: {
    borderRadius: 14,
    borderWidth: 1.2,
    marginBottom: 14,
    overflow: 'hidden',
  },
  errorBannerAmber: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  errorBannerRed: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  errorAccentStrip: {
    height: 3,
    width: '100%',
  },
  errorInnerContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 11,
    gap: 10,
  },
  errorIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  errorTextCol: {
    flex: 1,
  },
  errorTitleText: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 2,
  },
  errorBodyText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
    fontWeight: '500',
  },
  errorDismissBtn: {
    padding: 3,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 39, 56, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  forgotCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 22,
    borderWidth: 1,
    borderColor: '#E1EFEA',
    shadowColor: '#062738',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 8,
  },
  forgotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  forgotIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E8F7F4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  forgotTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#062738',
    letterSpacing: -0.4,
  },
  forgotSub: {
    marginTop: 5,
    fontSize: 13,
    color: '#5A7482',
    lineHeight: 18,
    marginBottom: 16,
  },
  forgotFields: {
    gap: 14,
  },
  resetErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  resetErrorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
  },
  blockedModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  blockedModalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
  },
  blockedModalTopStrip: {
    height: 5,
    width: '100%',
    backgroundColor: '#DC2626',
  },
  blockedModalHeaderZone: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 18,
    alignItems: 'center',
  },
  blockedShieldPulseCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  blockedShieldCore: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  blockedModalTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    marginBottom: 4,
  },
  blockedModalSub: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    fontWeight: '500',
  },
  blockedReasonCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    borderRadius: 14,
    margin: 18,
    padding: 12,
  },
  blockedReasonHeading: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#9F1239',
    marginBottom: 2,
  },
  blockedReasonText: {
    fontSize: 11,
    color: '#BE123C',
    lineHeight: 16,
    fontWeight: '500',
  },
  blockedModalActions: {
    flexDirection: 'row',
    paddingHorizontal: 18,
    paddingBottom: 20,
    gap: 10,
  },
  blockedDismissBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  blockedDismissText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  blockedSupportBtn: {
    flex: 1.3,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#DC2626',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    elevation: 3,
  },
  blockedSupportText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
