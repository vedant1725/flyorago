import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface SplashViewProps {
  onFinish?: () => void;
}

export const SplashView: React.FC<SplashViewProps> = ({ onFinish }) => {
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  // Stage 1: 3D Parcel (Slide from left -> Spin 360° in center -> Dissolve)
  const parcelX = useRef(new Animated.Value(-Math.round(windowWidth * 0.65))).current;
  const parcelScale = useRef(new Animated.Value(0.75)).current;
  const parcelOpacity = useRef(new Animated.Value(1)).current;
  const parcelSpin = useRef(new Animated.Value(0)).current;
  const ringScale = useRef(new Animated.Value(0.6)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;

  // Stage 2: Pure Large FlyoraGo Logo (no white box) + Wordmark
  const logoScale = useRef(new Animated.Value(0.65)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(18)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;

  // Bottom YouTube-style Progress Slider
  const progressAnim = useRef(new Animated.Value(0)).current;

  const TRACK_WIDTH = Math.min(Math.round(windowWidth * 0.42), 170);
  const SLIDER_WIDTH = Math.round(TRACK_WIDTH * 0.42);
  const translateX = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-SLIDER_WIDTH, TRACK_WIDTH],
  });

  const parcelRotate = parcelSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  useEffect(() => {
    const progressLoop = Animated.loop(
      Animated.timing(progressAnim, {
        toValue: 1,
        duration: 1100,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );
    progressLoop.start();

    // Stage 1: Slide from left -> Spin 360° with ripple ring -> Stage 2: Large Logo pop-in
    Animated.sequence([
      // 1a. Glide from left to dead center
      Animated.parallel([
        Animated.timing(parcelX, { toValue: 0, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.spring(parcelScale, { toValue: 1.15, friction: 6, tension: 65, useNativeDriver: true }),
      ]),
      // 1b. Spin 360° in center + expanding teal halo ripple
      Animated.parallel([
        Animated.timing(parcelSpin, { toValue: 1, duration: 720, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
        Animated.sequence([
          Animated.timing(ringOpacity, { toValue: 0.7, duration: 150, useNativeDriver: true }),
          Animated.parallel([
            Animated.timing(ringScale, { toValue: 1.8, duration: 570, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(ringOpacity, { toValue: 0, duration: 570, useNativeDriver: true }),
          ]),
        ]),
      ]),
      // 1c. Dissolve parcel
      Animated.parallel([
        Animated.timing(parcelOpacity, { toValue: 0, duration: 220, useNativeDriver: true }),
        Animated.timing(parcelScale, { toValue: 0.8, duration: 220, useNativeDriver: true }),
      ]),
      // 2. Pop in pure large FlyoraGo logo + wordmark
      Animated.parallel([
        Animated.timing(logoOpacity, { toValue: 1, duration: 340, useNativeDriver: true }),
        Animated.spring(logoScale, { toValue: 1, friction: 5, tension: 75, useNativeDriver: true }),
        Animated.timing(textOpacity, { toValue: 1, duration: 380, useNativeDriver: true }),
        Animated.timing(textTranslateY, { toValue: 0, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      ]),
    ]).start();

    const timer = setTimeout(() => {
      if (onFinishRef.current) onFinishRef.current();
    }, 3100);

    return () => {
      clearTimeout(timer);
      progressLoop.stop();
    };
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      {/* Existing Clean Sky/Aqua Gradient Background */}
      <LinearGradient
        colors={['#CCFBF1', '#E6FAF6', '#F0FDFA', '#F8FAFC', '#FFFFFF']}
        locations={[0, 0.2, 0.48, 0.76, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View
        style={[
          styles.glowOrbTopLeft,
          {
            width: Math.min(windowWidth * 0.7, 320),
            height: Math.min(windowWidth * 0.7, 320),
            borderRadius: Math.min(windowWidth * 0.7, 320) / 2,
          },
        ]}
        pointerEvents="none"
      />
      <View
        style={[
          styles.glowOrbBottomRight,
          {
            width: Math.min(windowWidth * 0.75, 340),
            height: Math.min(windowWidth * 0.75, 340),
            borderRadius: Math.min(windowWidth * 0.75, 340) / 2,
          },
        ]}
        pointerEvents="none"
      />

      {/* Dead-Center Stage */}
      <View style={styles.centerStage}>
        {/* Expanding Teal Ripple Ring */}
        <Animated.View
          style={[
            styles.rippleRing,
            {
              opacity: ringOpacity,
              transform: [{ scale: ringScale }],
            },
          ]}
          pointerEvents="none"
        />

        {/* Stage 1: Transparent 3D Parcel (Left -> Center -> 360° Spin) */}
        <Animated.View
          style={[
            styles.absoluteCenter,
            {
              opacity: parcelOpacity,
              transform: [
                { translateX: parcelX },
                { scale: parcelScale },
                { rotate: parcelRotate },
              ],
            },
          ]}
          pointerEvents="none"
        >
          <ExpoImage
            source={require('../../assets/images/parcel-3d-transparent.png')}
            style={{ width: 165, height: 165 }}
            contentFit="contain"
            priority="high"
            cachePolicy="memory-disk"
          />
        </Animated.View>

        {/* Stage 2: Pure Large FlyoraGo Logo (No White Box) + Wordmark */}
        <Animated.View
          style={{
            alignItems: 'center',
            opacity: logoOpacity,
            transform: [{ scale: logoScale }],
          }}
        >
          <ExpoImage
            source={require('../../assets/images/flyorago-original-symbol.png')}
            style={{ width: 132, height: 132 }}
            contentFit="contain"
            priority="high"
            cachePolicy="memory-disk"
          />

          <Animated.View
            style={{
              alignItems: 'center',
              marginTop: 18,
              opacity: textOpacity,
              transform: [{ translateY: textTranslateY }],
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              <Text style={styles.wordmark}>
                flyora<Text style={styles.wordmarkAccent}>go</Text>
              </Text>
              <Text style={styles.tm}>TM</Text>
            </View>
            <Text style={styles.tagline}>
              Ship. <Text style={styles.taglineAccent}>Travel.</Text> Connect.
            </Text>
          </Animated.View>
        </Animated.View>
      </View>

      {/* Bottom YouTube-Style Clean Loading Bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 24) + 12 }]}>
        <View style={[styles.track, { width: TRACK_WIDTH }]}>
          <Animated.View
            style={[
              styles.slider,
              { width: SLIDER_WIDTH, transform: [{ translateX }] },
            ]}
          />
        </View>
        <View style={styles.footerRow}>
          <Ionicons name="shield-checkmark" size={12} color="#0D9488" />
          <Text style={styles.footerCaption}>SECURE LOGISTICS NETWORK</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  glowOrbTopLeft: {
    position: 'absolute',
    top: -90,
    left: -90,
    backgroundColor: 'rgba(45, 212, 191, 0.28)',
  },
  glowOrbBottomRight: {
    position: 'absolute',
    bottom: -100,
    right: -100,
    backgroundColor: 'rgba(13, 148, 136, 0.16)',
  },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  absoluteCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rippleRing: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 2.5,
    borderColor: '#0D9488',
    backgroundColor: 'rgba(45, 212, 191, 0.14)',
  },
  wordmark: {
    fontSize: 34,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.8,
  },
  wordmarkAccent: {
    color: '#0D9488',
  },
  tm: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    marginTop: 6,
    marginLeft: 2,
  },
  tagline: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginTop: 6,
  },
  taglineAccent: {
    color: '#0D9488',
    fontWeight: '700',
  },
  bottomBar: {
    alignItems: 'center',
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CCFBF1',
    overflow: 'hidden',
    marginBottom: 12,
  },
  slider: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: '#0D9488',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footerCaption: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0D9488',
    letterSpacing: 1.4,
  },
});
