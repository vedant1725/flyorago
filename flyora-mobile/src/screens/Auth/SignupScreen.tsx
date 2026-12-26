import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../services/api';
import { promptGoogleIdToken } from '../../services/googleAuth';
import { getSafeHeaderPaddingTop } from '../../constants/responsive';
import {
  AuthBrandLockup,
  AuthCanvasBackground,
  AuthHeroIllustration,
  GoogleAuthButton,
  InsetAuthField,
  PrimaryAuthButton,
  useAuthLayoutMetrics,
} from './AuthShared';

interface SignupScreenProps {
  onNavigateToLogin: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SignupScreen: React.FC<SignupScreenProps> = ({
  onNavigateToLogin,
}) => {
  const { signup, verifyOtp, loginWithGoogle } = useAuth();
  const insets = useSafeAreaInsets();
  const { isCompact, formMaxWidth, signupSkySpacer } =
    useAuthLayoutMetrics();

  // Form states (single-step registration)
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreed, setAgreed] = useState(true);

  // Field-level validation messages
  const [nameError, setNameError] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');

  // Status states
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // OTP Verification state
  const [isOtpStep, setIsOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [resendCooldown, setResendCooldown] = useState(60);
  const [resending, setResending] = useState(false);

  const [shakeAnim] = useState(() => new Animated.Value(0));

  const triggerShake = () => {
    shakeAnim.setValue(0);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: -7, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 7, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -5, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
  };

  useEffect(() => {
    if (!isOtpStep || resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [isOtpStep, resendCooldown]);

  const clearFieldErrors = () => {
    setNameError('');
    setEmailError('');
    setPasswordError('');
    setConfirmError('');
    setErrorMessage('');
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || resending) return;
    setResending(true);
    setOtpError('');
    try {
      const res = await apiFetch('/api/auth/request-otp/', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      if (!res.success) {
        setOtpError(res.message || 'Failed to resend code.');
      } else {
        setResendCooldown(60);
        Alert.alert(
          'Code Sent',
          `A fresh 6-digit verification code was sent to ${email}`
        );
      }
    } catch (e: any) {
      setOtpError(e.message || 'Error resending code.');
    } finally {
      setResending(false);
    }
  };

  const handleSignup = async () => {
    clearFieldErrors();
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    let hasInvalidField = false;

    if (trimmedName.length < 2) {
      setNameError('Please enter your full name.');
      hasInvalidField = true;
    }
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address.');
      hasInvalidField = true;
    }
    if (!password || password.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      hasInvalidField = true;
    }
    if (password !== confirmPassword) {
      setConfirmError('Passwords do not match.');
      hasInvalidField = true;
    }

    if (hasInvalidField) {
      triggerShake();
      return;
    }

    if (!agreed) {
      setErrorMessage(
        'Please agree to the Terms of Service & Privacy Policy to continue.'
      );
      triggerShake();
      return;
    }

    setLoading(true);
    const nameParts = trimmedName.split(/\s+/);
    const firstName = nameParts[0] || 'Member';
    const lastName = nameParts.slice(1).join(' ') || '';

    const res = await signup({
      firstName,
      lastName,
      email: trimmedEmail,
      phone: '',
      password,
    });

    setLoading(false);

    if (res.success) {
      setIsOtpStep(true);
      setResendCooldown(60);
    } else {
      setErrorMessage(
        res.message || 'Registration failed. Please check your details.'
      );
      triggerShake();
    }
  };

  const handleVerifyOtp = async () => {
    if (otpCode.trim().length < 4) {
      setOtpError('Please enter the 6-digit verification code.');
      return;
    }

    setOtpLoading(true);
    setOtpError('');

    const res = await verifyOtp(email.trim().toLowerCase(), otpCode.trim());
    setOtpLoading(false);

    if (!res.success) {
      setOtpError(res.message || 'Invalid or expired verification code.');
    }
  };

  const handleGoogleSignup = async () => {
    setGoogleLoading(true);
    setErrorMessage('');
    const gRes = await promptGoogleIdToken();
    if (!gRes.idToken) {
      setGoogleLoading(false);
      if (!gRes.cancelled) {
        setErrorMessage(gRes.error || 'Google registration failed.');
      }
      return;
    }
    const res = await loginWithGoogle(gRes.idToken);
    setGoogleLoading(false);
    if (!res.success) {
      setErrorMessage(res.message || 'Google registration failed.');
    }
  };

  const topPad = getSafeHeaderPaddingTop(insets.top);
  const bottomPad = Math.max(insets.bottom, 16);
  const skySpacerHeight = signupSkySpacer;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <AuthCanvasBackground compactHero />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flexOne}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.innerColumn}>
            {/* Top Brand & Globe/Plane Hero */}
            <View style={[styles.topHeroGroup, { paddingTop: topPad + 6 }]}>
              <View style={styles.topBar}>
                <AuthBrandLockup size={isCompact ? 'sm' : 'md'} />
                <TouchableOpacity
                  style={styles.backBtn}
                  onPress={
                    isOtpStep ? () => setIsOtpStep(false) : onNavigateToLogin
                  }
                  hitSlop={{ top: 12, bottom: 12, left: 16, right: 16 }}
                >
                  <Ionicons name="chevron-back" size={19} color="#062738" />
                </TouchableOpacity>
              </View>

              <View style={styles.heroGlobeWrap} pointerEvents="none">
                <AuthHeroIllustration compact={true} />
              </View>
            </View>

            {/* Full-Width White Bottom Sheet */}
            <View
              style={[
                styles.bottomAuthSheet,
                { paddingBottom: Math.max(bottomPad, 14) },
                isCompact && styles.bottomAuthSheetCompact,
              ]}
            >
              <View style={styles.sheetInner}>
            {isOtpStep ? (
              <View style={styles.otpStage}>
                <View style={styles.otpHeaderBox}>
                  <View style={styles.otpIconCircle}>
                    <Ionicons name="mail-open-outline" size={28} color="#089A8D" />
                  </View>
                  <Text style={styles.pageTitle}>
                    Verify email<Text style={styles.titleDot}>.</Text>
                  </Text>
                  <Text style={styles.otpDesc}>
                    Enter the 6-digit code sent to{' '}
                    <Text style={styles.otpEmailHighlight}>{email}</Text>
                  </Text>
                </View>

                {!!otpError && (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={17} color="#DC2626" />
                    <Text style={styles.errorBannerText}>{otpError}</Text>
                  </View>
                )}

                <View style={styles.otpInputWrap}>
                  <Text style={styles.otpLabel}>Verification code</Text>
                  <TextInput
                    style={styles.otpInputField}
                    placeholder="• • • • • •"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    maxLength={6}
                    value={otpCode}
                    onChangeText={(t) => {
                      setOtpCode(t);
                      if (otpError) setOtpError('');
                    }}
                  />
                </View>

                <PrimaryAuthButton
                  title="Verify & Continue"
                  loading={otpLoading}
                  disabled={otpCode.trim().length !== 6}
                  onPress={handleVerifyOtp}
                />

                <TouchableOpacity
                  style={styles.resendCodeRow}
                  onPress={handleResendOtp}
                  disabled={resendCooldown > 0 || resending}
                >
                  <Ionicons
                    name="refresh-outline"
                    size={15}
                    color={resendCooldown > 0 ? '#94A3B8' : '#089A8D'}
                  />
                  <Text
                    style={[
                      styles.resendCodeText,
                      resendCooldown > 0 && { color: '#94A3B8' },
                    ]}
                  >
                    {resending
                      ? 'Sending code...'
                      : resendCooldown > 0
                        ? `Resend Code (${resendCooldown}s)`
                        : 'Resend Code'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.changeEmailBtn}
                  onPress={() => setIsOtpStep(false)}
                >
                  <Text style={styles.changeEmailText}>Back to Create Account</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.formStage}>
                <View>
                  <View style={styles.titleBlock}>
                    <Text
                      style={[
                        styles.pageTitle,
                        isCompact && styles.pageTitleCompact,
                      ]}
                    >
                      Create account
                    </Text>
                  </View>

                  {!!errorMessage && (
                    <Animated.View
                      style={[
                        styles.errorBanner,
                        { transform: [{ translateX: shakeAnim }] },
                      ]}
                    >
                      <Ionicons name="alert-circle" size={17} color="#DC2626" />
                      <Text style={styles.errorBannerText}>{errorMessage}</Text>
                    </Animated.View>
                  )}

                  <View style={styles.fieldsStack}>
                    <InsetAuthField
                      iconName="person-outline"
                      placeholder="Full name"
                      value={fullName}
                      onChangeText={(text) => {
                        setFullName(text);
                        if (nameError) setNameError('');
                        if (errorMessage) setErrorMessage('');
                      }}
                      autoCapitalize="words"
                      textContentType="name"
                      hasError={!!nameError}
                      errorText={nameError}
                      compact={isCompact}
                    />

                    <InsetAuthField
                      iconName="mail-outline"
                      placeholder="Email"
                      value={email}
                      onChangeText={(text) => {
                        setEmail(text);
                        if (emailError) setEmailError('');
                        if (errorMessage) setErrorMessage('');
                      }}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      autoCorrect={false}
                      textContentType="emailAddress"
                      hasError={!!emailError}
                      errorText={emailError}
                      compact={isCompact}
                    />

                    <InsetAuthField
                      iconName="lock-closed-outline"
                      placeholder="Password"
                      value={password}
                      onChangeText={(text) => {
                        setPassword(text);
                        if (passwordError) setPasswordError('');
                        if (errorMessage) setErrorMessage('');
                      }}
                      secureTextEntry={!showPassword}
                      textContentType="newPassword"
                      hasError={!!passwordError}
                      errorText={passwordError}
                      compact={isCompact}
                      rightElement={
                        <TouchableOpacity
                          onPress={() => setShowPassword((prev) => !prev)}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          style={styles.eyeBtn}
                        >
                          <Ionicons
                            name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                            size={18}
                            color="#6B8390"
                          />
                        </TouchableOpacity>
                      }
                    />

                    <InsetAuthField
                      iconName="shield-checkmark-outline"
                      placeholder="Confirm password"
                      value={confirmPassword}
                      onChangeText={(text) => {
                        setConfirmPassword(text);
                        if (confirmError) setConfirmError('');
                        if (errorMessage) setErrorMessage('');
                      }}
                      secureTextEntry={!showConfirmPassword}
                      textContentType="newPassword"
                      hasError={!!confirmError}
                      errorText={confirmError}
                      compact={isCompact}
                      rightElement={
                        <TouchableOpacity
                          onPress={() =>
                            setShowConfirmPassword((prev) => !prev)
                          }
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                          style={styles.eyeBtn}
                        >
                          <Ionicons
                            name={
                              showConfirmPassword
                                ? 'eye-off-outline'
                                : 'eye-outline'
                            }
                            size={18}
                            color="#6B8390"
                          />
                        </TouchableOpacity>
                      }
                    />

                    <TouchableOpacity
                      style={styles.termsRow}
                      onPress={() => {
                        setAgreed((prev) => !prev);
                        if (errorMessage) setErrorMessage('');
                      }}
                      activeOpacity={0.8}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          agreed && styles.checkboxActive,
                        ]}
                      >
                        {agreed && (
                          <Ionicons
                            name="checkmark"
                            size={10}
                            color="#FFFFFF"
                          />
                        )}
                      </View>
                      <Text style={styles.termsText}>
                        I agree to{' '}
                        <Text
                          style={styles.termsLink}
                          onPress={() =>
                            Alert.alert(
                              'Terms of Service',
                              'FlyoraGo luggage sharing policy.'
                            )
                          }
                        >
                          Terms of Service
                        </Text>{' '}
                        &{' '}
                        <Text
                          style={styles.termsLink}
                          onPress={() =>
                            Alert.alert(
                              'Privacy Policy',
                              'FlyoraGo privacy policy.'
                            )
                          }
                        >
                          Privacy Policy
                        </Text>
                      </Text>
                    </TouchableOpacity>

                    <PrimaryAuthButton
                      title="Create account"
                      loading={loading}
                      compact={isCompact}
                      onPress={handleSignup}
                    />
                  </View>

                  <View style={styles.dividerRow}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>or</Text>
                    <View style={styles.dividerLine} />
                  </View>

                  <GoogleAuthButton
                    loading={googleLoading}
                    disabled={loading}
                    compact={isCompact}
                    onPress={handleGoogleSignup}
                  />
                </View>

                <View style={styles.footerRow}>
                  <Text style={styles.footerPrompt}>
                    Already have an account?{' '}
                  </Text>
                  <TouchableOpacity onPress={onNavigateToLogin}>
                    <Text style={styles.footerLink}>Sign in</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
  },
  innerColumn: {
    flexGrow: 1,
    width: '100%',
    justifyContent: 'space-between',
  },
  topHeroGroup: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 22,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topBar: {
    width: '100%',
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroGlobeWrap: {
    width: '100%',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: -18,
  },
  heroGlobeImg: {
    width: '100%',
    maxWidth: 320,
  },
  bottomAuthSheet: {
    width: '100%',
    marginTop: 'auto',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 24,
    paddingTop: 20,
    shadowColor: '#062738',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 8,
  },
  bottomAuthSheetCompact: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  sheetInner: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D9EAE6',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#062738',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  topBarSpacer: {
    width: 34,
  },
  formStage: {
    flexGrow: 1,
    paddingTop: 6,
  },
  titleBlock: {
    marginBottom: 16,
  },
  pageTitle: {
    fontSize: 25,
    fontWeight: '800',
    color: '#062738',
    letterSpacing: -0.8,
    lineHeight: 29,
  },
  pageTitleCompact: {
    fontSize: 23,
    lineHeight: 27,
  },
  titleDot: {
    color: '#089A8D',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(254, 242, 242, 0.95)',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 10,
    gap: 8,
  },
  errorBannerText: {
    fontSize: 12,
    color: '#DC2626',
    fontWeight: '600',
    flex: 1,
  },
  fieldsStack: {
    gap: 11,
  },
  eyeBtn: {
    padding: 4,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 2,
  },
  checkbox: {
    width: 16,
    height: 16,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#7CC7BE',
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxActive: {
    backgroundColor: '#089A8D',
    borderColor: '#089A8D',
  },
  termsText: {
    flex: 1,
    fontSize: 11.5,
    color: '#466170',
    fontWeight: '500',
  },
  termsLink: {
    color: '#089A8D',
    fontWeight: '600',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(6, 39, 56, 0.1)',
  },
  dividerText: {
    fontSize: 11.5,
    color: '#6B8390',
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 'auto',
    paddingTop: 22,
    paddingBottom: 6,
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
  otpStage: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: 12,
  },
  otpHeaderBox: {
    alignItems: 'center',
    marginBottom: 18,
  },
  otpIconCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderWidth: 1.2,
    borderColor: 'rgba(8, 154, 141, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  otpDesc: {
    fontSize: 13,
    color: '#466170',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  otpEmailHighlight: {
    fontWeight: '700',
    color: '#089A8D',
  },
  otpInputWrap: {
    marginBottom: 16,
  },
  otpLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#546F7C',
    marginBottom: 6,
    marginLeft: 2,
  },
  otpInputField: {
    height: 56,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#089A8D',
    textAlign: 'center',
    textAlignVertical: 'center',
    includeFontPadding: false,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 8,
    color: '#062738',
  },
  resendCodeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 6,
  },
  resendCodeText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#089A8D',
  },
  changeEmailBtn: {
    alignItems: 'center',
    marginTop: 6,
    paddingVertical: 6,
  },
  changeEmailText: {
    fontSize: 13,
    color: '#466170',
    fontWeight: '600',
  },
});
