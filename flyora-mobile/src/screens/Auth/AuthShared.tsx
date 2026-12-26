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
        colors={['#B8E8DD', '#CDEFE7', '#E2F7F2', '#F4FCFA']}
        locations={[0, 0.25, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Concentric atmospheric orbital rings */}
      <View style={sharedStyles.orbitRingOuter} />
      <View style={sharedStyles.orbitRingInner} />

      {/* Soft upper-right ambient teal sky glow */}
      <View
        style={[
          sharedStyles.skyGlowTopRight,
          compactHero && sharedStyles.skyGlowCompact,
        ]}
      />

      {/* Soft upper-left cloud highlight */}
      <View style={sharedStyles.skyGlowTopLeft} />

      {/* Floating sparkle dots */}
      <View style={[sharedStyles.sparkleDot, { top: 48, right: 44, width: 6, height: 6 }]} />
      <View style={[sharedStyles.sparkleDot, { top: 96, left: 32, width: 4, height: 4, opacity: 0.7 }]} />
      <View style={[sharedStyles.sparkleDot, { top: 140, right: 26, width: 5, height: 5, opacity: 0.8 }]} />
      <View style={[sharedStyles.sparkleDot, { top: 68, left: '52%', width: 4, height: 4, opacity: 0.65 }]} />
    </View>
  );
};

interface AuthHeroIllustrationProps {
  compact?: boolean;
}

/**
 * Custom layered 3D teal globe + transparent airplane + soft clouds hero
 * matching the FlyoraGo reference design without baked-in text or white boxes.
 */
export const AuthHeroIllustration: React.FC<AuthHeroIllustrationProps> = ({
  compact = false,
}) => {
  const globeSize = compact ? 156 : 206;
  const planeWidth = compact ? 175 : 230;
  const planeHeight = Math.round(planeWidth * (113 / 374));

  return (
    <View
      style={[
        sharedStyles.heroStage,
        { height: compact ? 155 : 210 },
      ]}
      pointerEvents="none"
    >
      {/* Left soft background cloud */}
      <View style={[sharedStyles.cloudCluster, sharedStyles.cloudLeft]}>
        <View style={[sharedStyles.cloudPuff, { width: 56, height: 34, left: 0, bottom: 0 }]} />
        <View style={[sharedStyles.cloudPuff, { width: 46, height: 42, left: 24, bottom: 4 }]} />
        <View style={[sharedStyles.cloudPuff, { width: 42, height: 30, left: 52, bottom: 0 }]} />
      </View>

      {/* Right soft background cloud */}
      <View style={[sharedStyles.cloudCluster, sharedStyles.cloudRight]}>
        <View style={[sharedStyles.cloudPuff, { width: 50, height: 32, right: 0, bottom: 0 }]} />
        <View style={[sharedStyles.cloudPuff, { width: 44, height: 38, right: 26, bottom: 4 }]} />
      </View>

      {/* Glowing 3D Teal Globe */}
      <View
        style={[
          sharedStyles.globeOuterShadow,
          {
            width: globeSize,
            height: globeSize,
            borderRadius: globeSize / 2,
          },
        ]}
      >
        <LinearGradient
          colors={['#5EEAD4', '#14B8A6', '#0D9488', '#066B65']}
          locations={[0, 0.28, 0.68, 1]}
          start={{ x: 0.22, y: 0.12 }}
          end={{ x: 0.85, y: 0.92 }}
          style={[
            sharedStyles.globeBody,
            {
              width: globeSize,
              height: globeSize,
              borderRadius: globeSize / 2,
            },
          ]}
        >
          {/* Subtle latitude / longitude grid lines */}
          <View style={[sharedStyles.latLine, { top: '26%' }]} />
          <View style={[sharedStyles.latLine, { top: '50%' }]} />
          <View style={[sharedStyles.latLine, { top: '74%' }]} />
          <View style={sharedStyles.lonEllipse} />

          {/* Dotted flight route arc + destination pins */}
          <View style={sharedStyles.routeArc} />
          <View style={[sharedStyles.routePin, { left: '24%', bottom: '32%' }]} />
          <View style={[sharedStyles.routePin, { right: '20%', top: '36%' }]} />
        </LinearGradient>
      </View>

      {/* Crisp Flying Airplane */}
      <Image
        source={require('../../../assets/images/splash-plane.png')}
        style={[
          sharedStyles.heroPlaneImg,
          {
            width: planeWidth,
            height: planeHeight,
            transform: [{ rotate: '-10deg' }],
          },
        ]}
        resizeMode="contain"
        fadeDuration={0}
      />

      {/* Foreground fluffy white clouds at bottom edge blending into white sheet */}
      <View style={sharedStyles.bottomCloudsRow}>
        <View style={[sharedStyles.cloudPuffFg, { width: 92, height: 52, left: -14, bottom: -10 }]} />
        <View style={[sharedStyles.cloudPuffFg, { width: 78, height: 48, left: 48, bottom: -16 }]} />
        <View style={[sharedStyles.cloudPuffFg, { width: 64, height: 36, left: 112, bottom: -18 }]} />
        <View style={[sharedStyles.cloudPuffFg, { width: 84, height: 48, right: 38, bottom: -14 }]} />
        <View style={[sharedStyles.cloudPuffFg, { width: 96, height: 56, right: -16, bottom: -8 }]} />
      </View>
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
  label?: string;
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
    <View style={containerStyle}>
      {iconName ? (
        <Ionicons name={iconName} size={18} color={iconColor} />
      ) : null}

      <TextInput
        ref={inputRef}
        {...inputProps}
        placeholderTextColor="#64748B"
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
    </View>
  );

  return (
    <View style={sharedStyles.fieldOuter}>
      {(label || labelRight) ? (
        <View style={sharedStyles.fieldLabelRow}>
          {label ? (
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
          ) : <View />}
          {labelRight ? labelRight : null}
        </View>
      ) : null}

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
    backgroundColor: '#CDEFE7',
    overflow: 'hidden',
  },
  orbitRingOuter: {
    position: 'absolute',
    top: -40,
    alignSelf: 'center',
    width: 420,
    height: 420,
    borderRadius: 210,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
  },
  orbitRingInner: {
    position: 'absolute',
    top: 20,
    alignSelf: 'center',
    width: 310,
    height: 310,
    borderRadius: 155,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  sparkleDot: {
    position: 'absolute',
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  heroStage: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  globeOuterShadow: {
    shadowColor: '#066B65',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 8,
    marginTop: 14,
  },
  globeBody: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  latLine: {
    position: 'absolute',
    left: -10,
    right: -10,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  lonEllipse: {
    position: 'absolute',
    top: -10,
    bottom: -10,
    width: '52%',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  routeArc: {
    position: 'absolute',
    width: '72%',
    height: '44%',
    borderRadius: 999,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.78)',
    transform: [{ rotate: '-18deg' }],
  },
  routePin: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 4,
  },
  heroPlaneImg: {
    position: 'absolute',
    zIndex: 4,
    marginTop: -6,
    marginLeft: -10,
  },
  cloudCluster: {
    position: 'absolute',
    bottom: 24,
    width: 96,
    height: 48,
    zIndex: 1,
  },
  cloudLeft: {
    left: -8,
  },
  cloudRight: {
    right: -8,
  },
  cloudPuff: {
    position: 'absolute',
    borderRadius: 99,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
  },
  bottomCloudsRow: {
    position: 'absolute',
    left: -24,
    right: -24,
    bottom: 0,
    height: 46,
    zIndex: 5,
  },
  cloudPuffFg: {
    position: 'absolute',
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    shadowColor: '#0D9488',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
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
    height: '100%',
    minHeight: 44,
    fontSize: 15,
    fontWeight: '500',
    color: '#062738',
    paddingVertical: 0,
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
