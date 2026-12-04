import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Animated,
  Platform,
  Easing,
  Dimensions,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';

interface SplashViewProps {
  onFinish?: () => void;
}

const GLOBE_ASPECT_RATIO = 768 / 486;
const PLANE_ASPECT_RATIO = 374 / 113;
const HORIZON_IMAGE_MAX_WIDTH = 540;

/**
 * Production launch splash screen with asset-ready gating so animations never
 * clip on slower dev/Expo Go loads:
 * 1) Frosted globe & landmarks rise gently
 * 2) Airliner glides smoothly upward across the sky
 * 3) Brand emblem, wordmark, and tagline reveal in sequence
 */
export const SplashView: React.FC<SplashViewProps> = ({ onFinish }) => {
  const windowDims = useWindowDimensions();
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
  const insets = useSafeAreaInsets();

  const [loadedAssets, setLoadedAssets] = useState(0);
  const [timedOutReady, setTimedOutReady] = useState(false);
  const assetsReady = loadedAssets >= 3 || timedOutReady;
  const [horizonLayout, setHorizonLayout] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const hasStartedRef = useRef(false);
  const onFinishRef = useRef(onFinish);
  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  // Choreographed animated values
  const [globeOpacity] = useState(() => new Animated.Value(0));
  const [globeTranslateY] = useState(() => new Animated.Value(18));
  const [planeOpacity] = useState(() => new Animated.Value(0));
  const [planeTranslateX] = useState(() => new Animated.Value(-220));
  const [planeTranslateY] = useState(() => new Animated.Value(70));
  const [planeScale] = useState(() => new Animated.Value(0.72));
  const [planeFloatY] = useState(() => new Animated.Value(0));

  const [logoOpacity] = useState(() => new Animated.Value(0));
  const [logoScale] = useState(() => new Animated.Value(0.84));
  const [logoTranslateY] = useState(() => new Animated.Value(14));
  const [textOpacity] = useState(() => new Animated.Value(0));
  const [textTranslateY] = useState(() => new Animated.Value(10));
  const [progressAnim] = useState(() => new Animated.Value(0));

  const markAssetLoaded = useCallback(() => {
    setLoadedAssets((count) => count + 1);
  }, []);

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});

    // Safety gate: never block forever if an image load event is delayed
    const safetyTimer = setTimeout(() => {
      setTimedOutReady(true);
    }, 1800);

    return () => clearTimeout(safetyTimer);
  }, []);

  useEffect(() => {
    if (!assetsReady || hasStartedRef.current) return;
    hasStartedRef.current = true;

    const flightStartOffset = -Math.round(Math.min(width * 0.62, 260));
    planeTranslateX.setValue(flightStartOffset);

    // 1. Globe & skyline horizon rises softly
    const globeAnim = Animated.parallel([
      Animated.timing(globeOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(globeTranslateY, {
        toValue: 0,
        duration: 580,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    // 2. Airplane flies smoothly from lower-left upward into cruising position
    const planeFlightAnim = Animated.sequence([
      Animated.delay(80),
      Animated.parallel([
        Animated.timing(planeOpacity, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(planeTranslateX, {
          toValue: 0,
          duration: 1050,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(planeTranslateY, {
          toValue: 0,
          duration: 1050,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(planeScale, {
          toValue: 1,
          duration: 1050,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);

    // 3. Official logo blooms into focus as the plane climbs into place
    const logoRevealAnim = Animated.sequence([
      Animated.delay(520),
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 460,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 7,
          tension: 48,
          useNativeDriver: true,
        }),
        Animated.timing(logoTranslateY, {
          toValue: 0,
          duration: 460,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);

    // 4. Wordmark & tagline settle right after the emblem
    const textRevealAnim = Animated.sequence([
      Animated.delay(720),
      Animated.parallel([
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(textTranslateY, {
          toValue: 0,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);

    // Gentle living hover once cruising
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(planeFloatY, {
          toValue: -4,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(planeFloatY, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const progressLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(progressAnim, {
          toValue: 1,
          duration: 1150,
          easing: Easing.bezier(0.4, 0, 0.2, 1),
          useNativeDriver: true,
        }),
        Animated.timing(progressAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    Animated.parallel([
      globeAnim,
      planeFlightAnim,
      logoRevealAnim,
      textRevealAnim,
    ]).start(() => {
      floatLoop.start();
    });
    progressLoop.start();

    const finishTimer = setTimeout(() => {
      if (onFinishRef.current) onFinishRef.current();
    }, 2800);

    return () => {
      clearTimeout(finishTimer);
      floatLoop.stop();
      progressLoop.stop();
    };
  }, [
    assetsReady,
    globeOpacity,
    globeTranslateY,
    logoOpacity,
    logoScale,
    logoTranslateY,
    planeFloatY,
    planeOpacity,
    planeScale,
    planeTranslateX,
    planeTranslateY,
    progressAnim,
    textOpacity,
    textTranslateY,
    width,
  ]);

  const topInset = Math.max(insets.top, Platform.OS === 'android' ? 28 : 16);
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 20 : 18);
  const usableHeight = Math.max(height - topInset - bottomInset, 420);
  const isCompactHeight = usableHeight < 620;

  const topSpacing = Math.round(
    Math.min(Math.max(usableHeight * (isCompactHeight ? 0.03 : 0.06), 14), 52)
  );
  const logoSize = Math.round(
    Math.max(82, Math.min(usableHeight * 0.165, width * 0.34, 140))
  );
  const logoMarginBottom = isCompactHeight ? 6 : 10;
  const wordmarkFontSize = Math.round(
    Math.min(Math.max(usableHeight * 0.049, 28), 42)
  );
  const tmFontSize = Math.max(8, Math.round(wordmarkFontSize * 0.24));
  const taglineFontSize = Math.round(
    Math.min(Math.max(usableHeight * 0.019, 12.5), 15.5)
  );
  const taglineMarginTop = isCompactHeight ? 4 : 8;
  const mottoFontSize = Math.round(
    Math.min(Math.max(usableHeight * 0.016, 11), 13)
  );

  const brandBlockHeight =
    topSpacing +
    logoSize +
    logoMarginBottom +
    Math.round(wordmarkFontSize * 1.12) +
    taglineMarginTop +
    Math.round(taglineFontSize * 1.45) +
    12;
  const footerBlockHeight = 56;
  const fallbackHorizonHeight = Math.max(
    usableHeight - brandBlockHeight - footerBlockHeight - 24,
    130
  );

  const stageWidth =
    horizonLayout && horizonLayout.width > 0
      ? Math.min(horizonLayout.width, HORIZON_IMAGE_MAX_WIDTH)
      : Math.max(240, Math.min(width, HORIZON_IMAGE_MAX_WIDTH));
  const stageHeight =
    horizonLayout && horizonLayout.height > 0
      ? horizonLayout.height
      : fallbackHorizonHeight;

  // Fit globe cleanly inside lower portion and position airplane cleanly above it
  const maxGlobeHeight = Math.round(stageHeight * 0.72);
  const globeHeight = Math.max(
    90,
    Math.floor(Math.min(stageWidth / GLOBE_ASPECT_RATIO, maxGlobeHeight))
  );
  const globeWidth = Math.round(globeHeight * GLOBE_ASPECT_RATIO);

  const rawPlaneWidth = Math.round(globeWidth * 0.52);
  const rawPlaneHeight = Math.round(rawPlaneWidth / PLANE_ASPECT_RATIO);
  const idealPlaneBottom = Math.round(globeHeight * 0.98);
  const planeBottomOffset = Math.max(
    Math.round(globeHeight * 0.72),
    Math.min(idealPlaneBottom, stageHeight - rawPlaneHeight - 12)
  );
  const maxPlaneHeight = Math.max(28, stageHeight - planeBottomOffset - 8);
  const planeHeight = Math.min(rawPlaneHeight, maxPlaneHeight);
  const planeWidth = Math.round(planeHeight * PLANE_ASPECT_RATIO);
  const planeLeftOffset = Math.round((globeWidth - planeWidth) * 0.62);

  const trackWidth = Math.round(Math.min(Math.max(width * 0.34, 120), 160));
  const sliderWidth = Math.round(trackWidth * 0.44);

  const translateX = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-sliderWidth, trackWidth],
  });

  const combinedPlaneY = Animated.add(planeTranslateY, planeFloatY);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      <LinearGradient
        colors={['#DFF5F0', '#EEF9F6', '#FFFFFF', '#FFFFFF']}
        locations={[0, 0.22, 0.48, 1]}
        style={StyleSheet.absoluteFill}
      />

      <View
        style={[
          styles.safeColumn,
          { paddingTop: topInset, paddingBottom: bottomInset },
        ]}
      >
        {/* Zone 1: Official Emblem + Wordmark + Tagline */}
        <View style={[styles.brandSection, { marginTop: topSpacing }]}>
          <Animated.View
            style={{
              opacity: logoOpacity,
              transform: [
                { scale: logoScale },
                { translateY: logoTranslateY },
              ],
            }}
          >
            <Image
              source={require('../../assets/images/splash-brand-mark.png')}
              onLoadEnd={markAssetLoaded}
              style={{
                width: logoSize,
                height: logoSize,
                marginBottom: logoMarginBottom,
              }}
              resizeMode="contain"
              fadeDuration={0}
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.textGroup,
              {
                opacity: textOpacity,
                transform: [{ translateY: textTranslateY }],
              },
            ]}
          >
            <View style={styles.wordmarkRow}>
              <Text
                allowFontScaling={false}
                style={[
                  styles.wordmarkText,
                  {
                    fontSize: wordmarkFontSize,
                    lineHeight: Math.round(wordmarkFontSize * 1.12),
                  },
                ]}
              >
                flyora<Text style={styles.wordmarkAccent}>go</Text>
              </Text>
              <Text
                allowFontScaling={false}
                style={[
                  styles.tmText,
                  {
                    fontSize: tmFontSize,
                    marginTop: Math.round(wordmarkFontSize * 0.14),
                  },
                ]}
              >
                TM
              </Text>
            </View>

            <Text
              maxFontSizeMultiplier={1.15}
              style={[
                styles.taglineText,
                {
                  fontSize: taglineFontSize,
                  marginTop: taglineMarginTop,
                },
              ]}
            >
              Ship. <Text style={styles.taglineAccent}>Travel.</Text> Connect.
            </Text>
          </Animated.View>
        </View>

        {/* Zone 2: Animated Flight & Frosted Globe Horizon */}
        <View
          pointerEvents="none"
          onLayout={(event) => {
            const { width: w, height: h } = event.nativeEvent.layout;
            if (w > 0 && h > 0) {
              setHorizonLayout((prev) =>
                prev && prev.width === w && prev.height === h
                  ? prev
                  : { width: w, height: h }
              );
            }
          }}
          style={styles.horizonStage}
        >
          <View
            style={[
              styles.horizonAnchorBox,
              { width: globeWidth, height: stageHeight },
            ]}
          >
            {/* Globe, Indian skyline silhouettes & soft cloud mist */}
            <Animated.View
              style={[
                styles.globeWrap,
                {
                  width: globeWidth,
                  height: globeHeight,
                  opacity: globeOpacity,
                  transform: [{ translateY: globeTranslateY }],
                },
              ]}
            >
              <Image
                source={require('../../assets/images/splash-globe-base.png')}
                onLoadEnd={markAssetLoaded}
                style={{ width: globeWidth, height: globeHeight }}
                resizeMode="contain"
                fadeDuration={0}
              />
            </Animated.View>

            {/* Ascending Commercial Airliner */}
            <Animated.View
              style={[
                styles.planeWrap,
                {
                  bottom: planeBottomOffset,
                  left: planeLeftOffset,
                  width: planeWidth,
                  height: planeHeight,
                  opacity: planeOpacity,
                  transform: [
                    { translateX: planeTranslateX },
                    { translateY: combinedPlaneY },
                    { scale: planeScale },
                  ],
                },
              ]}
            >
              <Image
                source={require('../../assets/images/splash-plane.png')}
                onLoadEnd={markAssetLoaded}
                style={{ width: planeWidth, height: planeHeight }}
                resizeMode="contain"
                fadeDuration={0}
              />
            </Animated.View>
          </View>

          <LinearGradient
            colors={[
              'rgba(255,255,255,0)',
              'rgba(255,255,255,0.75)',
              'rgba(255,255,255,0.98)',
            ]}
            locations={[0, 0.55, 1]}
            style={styles.bottomMistVeil}
          />
        </View>

        {/* Zone 3: Progress Rail & Brand Motto */}
        <View style={styles.footerSection} pointerEvents="none">
          <View style={[styles.loaderTrack, { width: trackWidth }]}>
            <Animated.View
              style={[
                styles.loaderSlider,
                {
                  width: sliderWidth,
                  transform: [{ translateX }],
                },
              ]}
            >
              <LinearGradient
                colors={['#14B8A6', '#089A8D', '#062738']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.gradientBar}
              />
            </Animated.View>
          </View>

          <Text
            maxFontSizeMultiplier={1.15}
            style={[styles.mottoText, { fontSize: mottoFontSize }]}
          >
            India First.{' '}
            <Text style={styles.mottoAccent}>The World Next.</Text>
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  safeColumn: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    flexShrink: 0,
    zIndex: 3,
  },
  textGroup: {
    alignItems: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  wordmarkText: {
    fontWeight: '800',
    color: '#062738',
    letterSpacing: -1.4,
    includeFontPadding: false,
  },
  wordmarkAccent: {
    color: '#089A8D',
  },
  tmText: {
    fontWeight: '700',
    color: '#062738',
    opacity: 0.65,
    marginLeft: 2,
  },
  taglineText: {
    fontWeight: '600',
    color: '#1E3A4A',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  taglineAccent: {
    color: '#089A8D',
  },
  horizonStage: {
    flex: 1,
    width: '100%',
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'flex-end',
    overflow: 'hidden',
    position: 'relative',
    zIndex: 1,
  },
  horizonAnchorBox: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  globeWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
  },
  planeWrap: {
    position: 'absolute',
  },
  bottomMistVeil: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 52,
  },
  footerSection: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 6,
    paddingBottom: 6,
    paddingHorizontal: 24,
    backgroundColor: '#FFFFFF',
    flexShrink: 0,
    zIndex: 4,
  },
  loaderTrack: {
    height: 4,
    backgroundColor: 'rgba(8, 154, 141, 0.16)',
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 11,
  },
  loaderSlider: {
    height: '100%',
    borderRadius: 999,
    overflow: 'hidden',
  },
  gradientBar: {
    width: '100%',
    height: '100%',
  },
  mottoText: {
    fontWeight: '600',
    color: '#062738',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  mottoAccent: {
    color: '#089A8D',
  },
});
