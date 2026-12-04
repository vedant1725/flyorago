import React, { ComponentRef, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  Image,
  StyleSheet,
  ActivityIndicator,
  Animated,
  TextInputProps,
  useWindowDimensions,
  Dimensions,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

export function useAuthLayoutMetrics() {
  const windowDims = useWindowDimensions();
  const screenDims = Dimensions.get('screen');
  const fallbackDims = Dimensions.get('window');
  const width =
    windowDims.width > 0
      ? windowDims.width
      : fallbackDims.width > 0
        ? fallbackDims.width
        : 393;
  const height =
    windowDims.height > 0
      ? windowDims.height
      : fallbackDims.height > 0
        ? fallbackDims.height
        : 852;

  // Use physical screen height (or width) for compact sizing so opening the
  // soft keyboard on Android never flips isCompact mid-typing.
  const stableHeight =
    Platform.OS === 'web'
      ? height
      : screenDims.height > 0
        ? screenDims.height
        : height;

  const isCompact = stableHeight < 680 || width < 360;
  const formMaxWidth = Math.min(width - 36, 430);
  const heroWidth = Math.min(width, 480);
  const heroHeight = Math.round(heroWidth * 0.34);
  const loginSkySpacer = isCompact ? 8 : 14;
  const signupSkySpacer = isCompact ? 8 : 12;

  return {
    width,
    height,
    stableHeight,
    isCompact,
    formMaxWidth,
    heroWidth,
    heroHeight,
    loginSkySpacer,
    signupSkySpacer,
  };
}

interface AuthCanvasBackgroundProps {
  compactHero?: boolean;
}

/**
 * Seamless atmospheric sky canvas with soft radial highlights and horizon glow
 * shared across Login and Signup screens.
 */
export const AuthCanvasBackground: React.FC<AuthCanvasBackgroundProps> = ({
  compactHero = false,
}) => {
  return (
    <View
      style={[StyleSheet.absoluteFill, sharedStyles.canvasRoot]}
      pointerEvents="none"
    >
      <LinearGradient
        colors={['#D7F1EB', '#E9F8F4', '#F6FCFB', '#F9FCFB']}
        locations={[0, 0.28, 0.58, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Soft upper-right ambient teal sky glow */}
      <View
        style={[
          sharedStyles.skyGlowTopRight,
          compactHero && sharedStyles.skyGlowCompact,
        ]}
      />

      {/* Soft upper-left cloud highlight */}
      <View style={sharedStyles.skyGlowTopLeft} />

      {/* Subtle horizon ring accent */}
      <View style={sharedStyles.horizonRing} />
    </View>
  );
};

interface AuthBrandLockupProps {
  size?: 'md' | 'sm';
}

export const AuthBrandLockup: React.FC<AuthBrandLockupProps> = ({
  size = 'md',
}) => {
  const isSmall = size === 'sm';
  const tileSize = isSmall ? 34 : 40;
  const iconSize = isSmall ? 24 : 28;
  const fontSize = isSmall ? 19 : 22;

  return (
    <View style={sharedStyles.brandLockup}>
      <View
        style={[
          sharedStyles.brandTile,
          {
            width: tileSize,
            height: tileSize,
            borderRadius: isSmall ? 10 : 12,
          },
        ]}
      >
        <Image
          source={require('../../../assets/images/splash-logo-clean.png')}
          style={{ width: iconSize, height: iconSize }}
          resizeMode="contain"
          fadeDuration={0}
        />
      </View>
      <View style={sharedStyles.brandWordRow}>
        <Text
          allowFontScaling={false}
          style={[sharedStyles.brandWord, { fontSize }]}
        >
          flyora<Text style={sharedStyles.brandWordAccent}>go</Text>
        </Text>
      </View>
    </View>
  );
};

interface InsetAuthFieldProps extends TextInputProps {
  label: string;
  labelRight?: React.ReactNode;
  iconName?: keyof typeof Ionicons.glyphMap;
  errorText?: string;
  hasError?: boolean;
  compact?: boolean;
  shakeAnim?: Animated.Value;
  rightElement?: React.ReactNode;
}

/**
 * Executive auth input field with crisp external label, generous touch height,
 * smooth focus ring, and inline validation feedback.
 */
export const InsetAuthField: React.FC<InsetAuthFieldProps> = ({
  label,
  labelRight,
  iconName,
  errorText,
  hasError = false,
  compact = false,
  shakeAnim,
  rightElement,
  onFocus,
  onBlur,
  ...inputProps
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const iconColor = hasError
    ? '#DC2626'
    : isFocused
      ? '#089A8D'
      : '#647E8B';

  const containerStyle = [
    sharedStyles.fieldWell,
    compact && sharedStyles.fieldWellCompact,
    isFocused && !hasError && sharedStyles.fieldWellFocused,
    hasError && sharedStyles.fieldWellError,
  ];

  const boxContent = (
    <Pressable
      style={containerStyle}
      onPress={() => inputRef.current?.focus()}
    >
      {iconName ? (
        <Ionicons name={iconName} size={18} color={iconColor} />
      ) : null}

      <TextInput
        ref={inputRef}
        {...inputProps}
        placeholderTextColor="#94A3B8"
        style={[
          sharedStyles.textInput,
          compact && sharedStyles.textInputCompact,
          Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
        ]}
        onFocus={(e) => {
          setIsFocused(true);
          if (onFocus) onFocus(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          if (onBlur) onBlur(e);
        }}
      />

      {hasError && !rightElement ? (
        <Ionicons name="alert-circle" size={18} color="#DC2626" />
      ) : (
        rightElement
      )}
    </Pressable>
  );

  return (
    <View style={sharedStyles.fieldOuter}>
      <View style={sharedStyles.fieldLabelRow}>
        <Text
          allowFontScaling={false}
          style={[
            sharedStyles.fieldLabel,
            compact && sharedStyles.fieldLabelCompact,
            isFocused && !hasError && sharedStyles.fieldLabelFocused,
            hasError && sharedStyles.fieldLabelError,
          ]}
        >
          {label}
        </Text>
        {labelRight ? labelRight : null}
      </View>

      {shakeAnim ? (
        <Animated.View style={{ transform: [{ translateX: shakeAnim }] }}>
          {boxContent}
        </Animated.View>
      ) : (
        boxContent
      )}

      {!!errorText && (
        <View style={sharedStyles.errorFootnoteRow}>
          <Ionicons name="alert-circle-outline" size={13} color="#DC2626" />
          <Text style={sharedStyles.errorFootnoteText}>{errorText}</Text>
        </View>
      )}
    </View>
  );
};

interface PrimaryAuthButtonProps {
  title: string;
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onPress: () => void;
}

export const PrimaryAuthButton: React.FC<PrimaryAuthButtonProps> = ({
  title,
  loading = false,
  disabled = false,
  compact = false,
  onPress,
}) => (
  <TouchableOpacity
    style={[
      sharedStyles.primaryBtn,
      compact && sharedStyles.primaryBtnCompact,
      disabled && sharedStyles.primaryBtnDisabled,
    ]}
    onPress={onPress}
    disabled={disabled || loading}
    activeOpacity={0.88}
  >
    <LinearGradient
      colors={['#0CAEA0', '#089A8D', '#066E65']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={sharedStyles.primaryBtnGradient}
    >
      {loading ? (
        <ActivityIndicator color="#FFFFFF" size="small" />
      ) : (
        <View style={sharedStyles.primaryBtnContent}>
          <Text style={sharedStyles.primaryBtnText}>{title}</Text>
          <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
        </View>
      )}
    </LinearGradient>
  </TouchableOpacity>
);

interface GoogleAuthButtonProps {
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onPress: () => void;
}

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  loading = false,
  disabled = false,
  compact = false,
  onPress,
}) => (
  <TouchableOpacity
    style={[
      sharedStyles.googleBtn,
      compact && sharedStyles.googleBtnCompact,
    ]}
    onPress={onPress}
    disabled={disabled || loading}
    activeOpacity={0.85}
  >
    {loading ? (
      <ActivityIndicator size="small" color="#089A8D" />
    ) : (
      <View style={sharedStyles.googleBtnInner}>
        <Image
          source={require('../../../assets/images/google-g.png')}
          style={sharedStyles.googleIcon}
          resizeMode="contain"
          fadeDuration={0}
        />
        <Text style={sharedStyles.googleBtnText}>Continue with Google</Text>
      </View>
    )}
  </TouchableOpacity>
);

const sharedStyles = StyleSheet.create({
  canvasRoot: {
    overflow: 'hidden',
  },
  skyGlowTopRight: {
    position: 'absolute',
    top: -90,
    right: -70,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(8, 154, 141, 0.09)',
  },
  skyGlowCompact: {
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -80,
    right: -60,
  },
  skyGlowTopLeft: {
    position: 'absolute',
    top: 30,
    left: -100,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
  },
  horizonRing: {
    position: 'absolute',
    top: 85,
    alignSelf: 'center',
    width: 520,
    height: 520,
    borderRadius: 260,
    borderWidth: 1,
    borderColor: 'rgba(8, 154, 141, 0.08)',
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandTile: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D6ECE7',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#062738',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  brandWordRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  brandWord: {
    fontWeight: '800',
    letterSpacing: -0.7,
    color: '#062738',
    includeFontPadding: false,
  },
  brandWordAccent: {
    color: '#089A8D',
  },
  fieldOuter: {
    width: '100%',
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#1E3B49',
    letterSpacing: -0.1,
  },
  fieldLabelCompact: {
    fontSize: 12,
  },
  fieldLabelFocused: {
    color: '#089A8D',
  },
  fieldLabelError: {
    color: '#DC2626',
  },
  fieldWell: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: '#F8FCFB',
    borderWidth: 1.5,
    borderColor: '#D7E7E4',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  fieldWellCompact: {
    minHeight: 46,
    borderRadius: 13,
  },
  fieldWellFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: '#089A8D',
    borderWidth: 1.5,
  },
  fieldWellError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#EF4444',
    borderWidth: 1.5,
  },
  textInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    fontSize: 15,
    fontWeight: '500',
    color: '#062738',
    paddingVertical: 8,
    margin: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  textInputCompact: {
    fontSize: 14,
  },
  errorFootnoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 5,
    paddingLeft: 2,
  },
  errorFootnoteText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#DC2626',
    flex: 1,
  },
  primaryBtn: {
    height: 52,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#089A8D',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 14,
    elevation: 4,
  },
  primaryBtnCompact: {
    height: 48,
    borderRadius: 13,
  },
  primaryBtnDisabled: {
    opacity: 0.72,
  },
  primaryBtnGradient: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  googleBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.25,
    borderColor: '#D8E7E4',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#062738',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  googleBtnCompact: {
    height: 46,
    borderRadius: 13,
  },
  googleBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  googleIcon: {
    width: 18,
    height: 18,
  },
  googleBtnText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#062738',
  },
});
