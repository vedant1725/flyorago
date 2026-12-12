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
import { promptGoogleAuth } from '../../services/googleAuth';
import {
  getApiBaseUrl,
  setApiBaseUrl,
  resetApiBaseUrl,
  testServerConnection,
  LOCAL_BACKEND_URL,
  PRODUCTION_API_URL,
} from '../../services/api';
import { Storage, STORAGE_KEYS } from '../../services/storage';
import { getSafeHeaderPaddingTop, fontScale } from '../../constants/responsive';

const { width } = Dimensions.get('window');

type LoginErrorType =
  | 'EMAIL_NOT_FOUND'
  | 'WRONG_PASSWORD'
  | 'ACCOUNT_LOCKED_TEMPORARY'
  | 'ACCOUNT_BLOCKED'
  | 'SERVER_ERROR'
  | null;

interface LoginScreenProps {
  onNavigateToSignup: (initialEmail?: string, autoOpenOtp?: boolean) => void;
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

  // Server Endpoint Switcher & Live Diagnostics
  const [activeServerUrl, setActiveServerUrl] = useState(LOCAL_BACKEND_URL);
  const [showServerModal, setShowServerModal] = useState(false);
  const [serverDraftUrl, setServerDraftUrl] = useState(LOCAL_BACKEND_URL);
  const [testingServer, setTestingServer] = useState(false);
  const [serverTestResult, setServerTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [currentUrl, savedRemember, savedEmail] = await Promise.all([
        getApiBaseUrl(),
        Storage.getItem(STORAGE_KEYS.REMEMBER_ME),
        Storage.getItem(STORAGE_KEYS.SAVED_EMAIL),
      ]);
      if (!mounted) return;
      setActiveServerUrl(currentUrl);
      setServerDraftUrl(currentUrl);
      if (savedRemember === 'false') {
        setRememberMe(false);
      } else if (savedEmail) {
        setEmail(savedEmail);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Animated values for Shake and Banner Entrance
  const bannerAnim = useRef(new Animated.Value(1)).current;
  const bannerScale = useRef(new Animated.Value(1)).current;
  const emailShakeAnim = useRef(new Animated.Value(0)).current;
  const passwordShakeAnim = useRef(new Animated.Value(0)).current;
  const generalShakeAnim = useRef(new Animated.Value(0)).current;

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
    clearError();
    try {
      const cleanEmail = email.trim().toLowerCase();
      if (rememberMe) {
        await Storage.setItem(STORAGE_KEYS.REMEMBER_ME, 'true');
        await Storage.setItem(STORAGE_KEYS.SAVED_EMAIL, cleanEmail);
      } else {
        await Storage.setItem(STORAGE_KEYS.REMEMBER_ME, 'false');
        await Storage.removeItem(STORAGE_KEYS.SAVED_EMAIL);
      }

      const res = await login(cleanEmail, password);

      if (!res.success) {
        if (res.isVerified === false) {
          onNavigateToSignup(res.email || cleanEmail, true);
          return;
        }

        const code = (res.errorCode || res?.errors?.error_code || '').toUpperCase();
        const msg = res.message || 'Login failed.';

        if (code === 'EMAIL_NOT_FOUND' || msg.toLowerCase().includes('no account found') || msg.toLowerCase().includes('email address')) {
          setErrorType('EMAIL_NOT_FOUND');
          setErrorMessage(msg);
          setEmailFieldError(true);
          setPasswordFieldError(false);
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
          setEmailFieldError(false);
          setPasswordFieldError(true);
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
          setEmailFieldError(false);
          setPasswordFieldError(true);
          triggerShake(passwordShakeAnim);
          showBannerAnimation();
        } else {
          setErrorType('SERVER_ERROR');
          setErrorMessage(msg);
          setEmailFieldError(false);
          setPasswordFieldError(false);
          triggerShake(generalShakeAnim);
          showBannerAnimation();
        }
      }
    } catch (err: any) {
      setErrorType('SERVER_ERROR');
      setErrorMessage(err?.message || 'Unable to sign in. Please try again.');
      triggerShake(generalShakeAnim);
      showBannerAnimation();
    } finally {
      setLoading(false);
    }
  };

  const handleOpenServerModal = async () => {
    const current = await getApiBaseUrl();
    setServerDraftUrl(current);
    setServerTestResult(null);
    setShowServerModal(true);
  };

  const handleTestServer = async (urlToTest?: string) => {
    setTestingServer(true);
    setServerTestResult(null);
    const result = await testServerConnection(urlToTest || serverDraftUrl);
    setServerTestResult({ ok: result.ok, message: result.message });
    setTestingServer(false);
  };

  const handleSaveServer = async (urlOverride?: string) => {
    const nextUrl = (urlOverride || serverDraftUrl).trim().replace(/\/+$/, '');
    if (!nextUrl) return;
    await setApiBaseUrl(nextUrl);
    setActiveServerUrl(nextUrl);
    setServerDraftUrl(nextUrl);
    setShowServerModal(false);
    clearError();
  };

  const handleResetServer = async () => {
    const defUrl = await resetApiBaseUrl();
    setActiveServerUrl(defUrl);
    setServerDraftUrl(defUrl);
    setServerTestResult(null);
    await handleTestServer(defUrl);
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    clearError();
    try {
      const authResult = await promptGoogleAuth();
      if (!authResult.success) {
        setGoogleLoading(false);
        if (authResult.message && !authResult.message.includes('cancelled')) {
          setErrorType('SERVER_ERROR');
          setErrorMessage(authResult.message);
          showBannerAnimation();
        }
        return;
      }

      const res = await loginWithGoogle(authResult.credential, {
        access_token: authResult.access_token,
        email: authResult.email,
        name: authResult.name,
        picture: authResult.picture,
      });

      setGoogleLoading(false);
      if (!res.success) {
        setErrorType('SERVER_ERROR');
        setErrorMessage(res.message || 'Google sign-in was cancelled or failed.');
        showBannerAnimation();
      }
    } catch (err: any) {
      setGoogleLoading(false);
      setErrorType('SERVER_ERROR');
      setErrorMessage(err.message || 'Google sign-in failed.');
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
          {/* Original Official Flyorago 3D Box & Flight Logo */}
          <View style={styles.logoBlock}>
            <ExpoImage
              source={require('../../../assets/images/flyorago-original-symbol.png')}
              style={styles.originalLogo}
              contentFit="contain"
              priority="high"
            />
            <Text style={styles.brandTitleText}>
              FLYORA<Text style={styles.brandTitleAccent}>GO</Text>
            </Text>
          </View>

          {/* Heading with Deep Forest Green & Crystal Aqua Theme */}
          <View style={styles.headingBlock}>
            <View style={styles.pillBadge}>
              <Ionicons name="sparkles" size={13} color="#0D9488" />
              <Text style={styles.pillBadgeText}>Smart Travel Logistics</Text>
            </View>
            <Text style={styles.welcomeTitle}>
              Welcome <Text style={styles.welcomeAccent}>Back</Text>
            </Text>
            <Text style={styles.welcomeSub}>
              Sign in to manage flights, luggage space & escrow securely
            </Text>
          </View>

          {/* Quick 1-Tap Fill & Server Endpoint Pill Row */}
          <View style={styles.quickActionRow}>
            <TouchableOpacity
              style={styles.quickFillPill}
              onPress={() => {
                setEmail('akashbppatel001@gmail.com');
                setPassword('12345678');
                clearError();
              }}
              activeOpacity={0.8}
            >
              <Ionicons name="flash" size={13} color="#0D9488" />
              <Text style={styles.quickFillText}>Quick Fill (Akash)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.serverPill}
              onPress={handleOpenServerModal}
              activeOpacity={0.8}
            >
              <Ionicons name="server-outline" size={13} color="#0F766E" />
              <Text style={styles.serverPillText} numberOfLines={1}>
                {activeServerUrl.includes('api.flyorago.me') ? 'Live API' : activeServerUrl.replace(/^https?:\/\//, '')}
              </Text>
            </TouchableOpacity>
          </View>

              <View
                style={[
                  styles.heroSkyStrip,
                  isCompact && styles.heroSkyStripCompact,
                ]}
              />

              <View style={styles.errorInnerContent}>
                {/* Error Icon Circle */}
                <View
                  style={[
                    styles.errorIconWrap,
                    errorType === 'EMAIL_NOT_FOUND' ? { backgroundColor: '#FEF3C7' } : { backgroundColor: '#FEE2E2' },
                  ]}
                >
                  {errorType === 'EMAIL_NOT_FOUND' ? (
                    <Ionicons name="person-remove" size={18} color="#D97706" />
                  ) : errorType === 'ACCOUNT_LOCKED_TEMPORARY' ? (
                    <Ionicons name="shield-half" size={18} color="#E11D48" />
                  ) : errorType === 'SERVER_ERROR' ? (
                    <Ionicons
                      name={
                        errorMessage.toLowerCase().includes('connect') ||
                          errorMessage.toLowerCase().includes('timed out')
                          ? 'cloud-offline'
                          : 'alert-circle'
                      }
                      size={18}
                      color="#DC2626"
                    />
                  ) : (
                    <Ionicons name="key" size={18} color="#DC2626" />
                  )}
                </View>

                {/* Error Text Details */}
                <View style={styles.errorTextCol}>
                  <Text
                    style={[
                      styles.errorTitleText,
                      errorType === 'EMAIL_NOT_FOUND' ? { color: '#B45309' } : { color: '#991B1B' },
                    ]}
                  >
                    {errorType === 'EMAIL_NOT_FOUND'
                      ? 'Email not recognized'
                      : errorType === 'ACCOUNT_LOCKED_TEMPORARY'
                        ? 'Security Lockout (1 Hour)'
                        : errorType === 'SERVER_ERROR'
                          ? errorMessage.toLowerCase().includes('connect') ||
                            errorMessage.toLowerCase().includes('timed out')
                            ? 'Server Connection Error'
                            : 'Sign-In Error'
                          : 'Incorrect password'}
                  </Text>
                  <Text style={styles.errorBodyText}>{errorMessage}</Text>
                  {errorType === 'SERVER_ERROR' &&
                    (errorMessage.toLowerCase().includes('connect') ||
                      errorMessage.toLowerCase().includes('timed out') ||
                      errorMessage.toLowerCase().includes('reach') ||
                      errorMessage.toLowerCase().includes('canceled')) && (
                      <TouchableOpacity
                        onPress={handleOpenServerModal}
                        style={styles.errorFixLink}
                        activeOpacity={0.75}
                      >
                        <Ionicons name="server-outline" size={13} color="#0D9488" />
                        <Text style={styles.errorFixLinkText}>Test / Switch Server</Text>
                      </TouchableOpacity>
                    )}
                </View>

                {/* Dismiss Button */}
                <TouchableOpacity
                  onPress={clearError}
                  style={styles.errorDismissBtn}
                  hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                >
                  <Ionicons name="close" size={18} color="#94A3B8" />
                </TouchableOpacity>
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

            {/* Navigation Footer */}
            <View style={styles.footerRow}>
              <Text style={styles.footerPrompt}>Don't have an account? </Text>
              <TouchableOpacity onPress={() => onNavigateToSignup()}>
                <Text style={styles.footerLink}>Create Account</Text>
              </TouchableOpacity>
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
                onPress={() => Linking.openURL('mailto:support@flyorago.me')}
              >
                <Ionicons name="mail" size={16} color="#FFFFFF" />
                <Text style={styles.blockedSupportText}>Contact Support</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Server Endpoint & Connectivity Diagnostics Modal */}
      <Modal
        visible={showServerModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowServerModal(false)}
      >
        <View style={styles.blockedModalOverlay}>
          <View style={styles.serverModalCard}>
            <View style={styles.serverModalHeader}>
              <Ionicons name="server" size={20} color="#0D9488" />
              <Text style={styles.serverModalTitle}>Backend Server Settings</Text>
            </View>
            <Text style={styles.serverModalSub}>
              Switch between your local Django backend and live server, or test connectivity before signing in.
            </Text>

            <View style={styles.presetRow}>
              <TouchableOpacity
                style={styles.presetChip}
                onPress={() => {
                  setServerDraftUrl(LOCAL_BACKEND_URL);
                  setServerTestResult(null);
                }}
              >
                <Text style={styles.presetChipText}>Local ({LOCAL_BACKEND_URL.replace(/^https?:\/\//, '')})</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.presetChip}
                onPress={() => {
                  setServerDraftUrl(PRODUCTION_API_URL);
                  setServerTestResult(null);
                }}
              >
                <Text style={styles.presetChipText}>Live (api.flyorago.me)</Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.serverModalInput}
              value={serverDraftUrl}
              onChangeText={(t) => {
                setServerDraftUrl(t);
                setServerTestResult(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://192.168.0.122:8000"
              placeholderTextColor="#94A3B8"
            />

            {serverTestResult && (
              <View
                style={[
                  styles.serverTestBanner,
                  serverTestResult.ok ? styles.serverTestOk : styles.serverTestFail,
                ]}
              >
                <Ionicons
                  name={serverTestResult.ok ? 'checkmark-circle' : 'alert-circle'}
                  size={16}
                  color={serverTestResult.ok ? '#059669' : '#DC2626'}
                />
                <Text
                  style={[
                    styles.serverTestText,
                    { color: serverTestResult.ok ? '#065F46' : '#991B1B' },
                  ]}
                >
                  {serverTestResult.message}
                </Text>
              </View>
            )}

            <View style={styles.serverActionRow}>
              <TouchableOpacity
                style={styles.serverTestBtn}
                onPress={() => handleTestServer()}
                disabled={testingServer}
              >
                {testingServer ? (
                  <ActivityIndicator size="small" color="#0D9488" />
                ) : (
                  <Text style={styles.serverTestBtnText}>Test</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.serverResetBtn}
                onPress={handleResetServer}
                disabled={testingServer}
              >
                <Text style={styles.serverResetBtnText}>Reset</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.blockedModalActions}>
              <TouchableOpacity
                style={styles.blockedDismissBtn}
                onPress={() => setShowServerModal(false)}
              >
                <Text style={styles.blockedDismissText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.serverSaveBtn}
                onPress={() => handleSaveServer()}
              >
                <Text style={styles.blockedSupportText}>Save & Use</Text>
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
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingBottom: 40,
    justifyContent: 'center',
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
  brandTitleText: {
    fontSize: fontScale(22),
    fontWeight: '900',
    color: '#0A1628',
    letterSpacing: 1.2,
  },
  brandTitleAccent: {
    color: '#0D9488',
  },
  headingBlock: {
    alignItems: 'center',
    marginBottom: 14,
    zIndex: 2,
  },
  pillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  pillBadgeText: {
    fontSize: fontScale(11),
    fontWeight: '800',
    color: '#0F766E',
    letterSpacing: 0.4,
  },
  welcomeTitle: {
    fontSize: fontScale(26),
    fontWeight: '900',
    color: '#062738',
    letterSpacing: -0.5,
  },
  welcomeAccent: {
    color: '#0D9488',
  },
  welcomeSub: {
    fontSize: fontScale(13),
    color: '#475569',
    marginTop: 5,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: fontScale(18),
    maxWidth: 290,
  },
  quickActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
    zIndex: 2,
  },
  quickFillPill: {
    flexDirection: 'row',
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
    gap: 6,
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 2,
  },
  serverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(240, 253, 250, 0.9)',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 5,
    maxWidth: 185,
  },
  serverPillText: {
    fontSize: fontScale(11),
    fontWeight: '700',
    color: '#0F766E',
    flexShrink: 1,
  },
  quickFillText: {
    fontSize: fontScale(11.5),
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
  errorFixLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    alignSelf: 'flex-start',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  errorFixLinkText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F766E',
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
  formContainer: {
    width: '100%',
    zIndex: 2,
  },
  fieldWrapper: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#0F766E',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  inputAquaGlass: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1.4,
    borderColor: '#CCFBF1',
    borderRadius: 16,
    height: 52,
    paddingHorizontal: 12,
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  inputIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E6FAF6',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  textInput: {
    flex: 1,
    fontSize: 14.5,
    color: '#0F172A',
    fontWeight: '600',
  },
  eyeBtn: {
    padding: 6,
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#5EEAD4',
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  rememberText: {
    fontSize: 13,
    color: '#334155',
    fontWeight: '600',
  },
  forgotText: {
    fontSize: 13,
    color: '#0D9488',
    fontWeight: '700',
  },
  loginBtn: {
    height: 52,
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
    elevation: 4,
    marginBottom: 18,
  },
  btnGradient: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loginBtnText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
  },
  googleAquaBtn: {
    height: 50,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.2,
    borderColor: '#CCFBF1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  googleBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  googleIcon: {
    width: 20,
    height: 20,
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerPrompt: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  footerLink: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0D9488',
  },
  serverModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 8,
  },
  serverModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  serverModalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  serverModalSub: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 17,
    marginBottom: 12,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  presetChip: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  presetChipText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F766E',
  },
  serverModalInput: {
    borderWidth: 1.2,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    marginBottom: 10,
  },
  serverTestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    marginBottom: 10,
  },
  serverTestOk: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  serverTestFail: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  serverTestText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  serverActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  serverTestBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#5EEAD4',
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serverTestBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F766E',
  },
  serverResetBtn: {
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  serverResetBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  serverSaveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#0D9488',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
