import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  checkInternetReachability,
  subscribeNetworkStatus,
} from '../services/networkMonitor';

const MiniRadarRing: React.FC<{ delay: number; active: boolean }> = ({ delay, active }) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      anim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(anim, {
          toValue: 1,
          duration: 2000,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active, delay, anim]);

  const scale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.7, 1.85],
  });

  const opacity = anim.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [0.6, 0.35, 0],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.radarRing,
        {
          opacity,
          transform: [{ scale }],
        },
      ]}
    />
  );
};

export const OfflineOverlay: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [isOffline, setIsOffline] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [showBackOnline, setShowBackOnline] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const wasOfflineRef = useRef(false);
  const backOnlineTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const slideY = useRef(new Animated.Value(-140)).current;
  const shakeX = useRef(new Animated.Value(0)).current;
  const floatY = useRef(new Animated.Value(0)).current;
  const dotPulse = useRef(new Animated.Value(1)).current;

  const triggerSlideIn = useCallback(() => {
    slideY.setValue(-140);
    Animated.spring(slideY, {
      toValue: 0,
      friction: 8,
      tension: 72,
      useNativeDriver: true,
    }).start();
  }, [slideY]);

  const triggerShake = useCallback(() => {
    shakeX.setValue(0);
    Animated.sequence([
      Animated.timing(shakeX, { toValue: -8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 8, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: -5, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 5, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeX, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  }, [shakeX]);

  // Levitating airplane animation inside the top floating banner
  useEffect(() => {
    if (!isOffline || minimized) return;
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatY, {
          toValue: -3.5,
          duration: 1250,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatY, {
          toValue: 3.5,
          duration: 1250,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    floatLoop.start();
    return () => floatLoop.stop();
  }, [isOffline, minimized, floatY]);

  // Pulsing dot when minimized
  useEffect(() => {
    if (!isOffline || !minimized) return;
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(dotPulse, {
          toValue: 0.3,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(dotPulse, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    pulseLoop.start();
    return () => pulseLoop.stop();
  }, [isOffline, minimized, dotPulse]);

  useEffect(() => {
    const unsub = subscribeNetworkStatus((online) => {
      if (!online) {
        if (backOnlineTimerRef.current) {
          clearTimeout(backOnlineTimerRef.current);
          backOnlineTimerRef.current = null;
        }
        setShowBackOnline(false);
        if (!wasOfflineRef.current) {
          wasOfflineRef.current = true;
          setMinimized(false);
          setIsOffline(true);
          triggerSlideIn();
        } else {
          setIsOffline(true);
        }
      } else {
        if (wasOfflineRef.current) {
          wasOfflineRef.current = false;
          setIsOffline(false);
          setMinimized(false);
          setShowBackOnline(true);
          triggerSlideIn();
          backOnlineTimerRef.current = setTimeout(() => {
            Animated.timing(slideY, {
              toValue: -140,
              duration: 240,
              useNativeDriver: true,
            }).start(() => setShowBackOnline(false));
          }, 2200);
        }
      }
    });

    checkInternetReachability();

    const interval = setInterval(() => {
      checkInternetReachability();
    }, isOffline ? 4000 : 18000);

    return () => {
      unsub();
      clearInterval(interval);
    };
  }, [isOffline, triggerSlideIn, slideY]);

  const handleRetry = useCallback(async () => {
    if (retrying) return;
    setRetrying(true);
    const ok = await checkInternetReachability();
    setRetrying(false);
    if (!ok) {
      triggerShake();
    }
  }, [retrying, triggerShake]);

  const floatRotate = floatY.interpolate({
    inputRange: [-3.5, 3.5],
    outputRange: ['-3deg', '3deg'],
  });

  if (!isOffline && !showBackOnline) return null;

  const topOffset = Math.max(insets.top, 10) + 6;

  // 1. Back Online Celebration Pill
  if (showBackOnline) {
    return (
      <View pointerEvents="box-none" style={[styles.container, { top: topOffset }]}>
        <Animated.View
          style={[
            styles.backOnlinePill,
            { transform: [{ translateY: slideY }] },
          ]}
        >
          <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
          <Text style={styles.backOnlineText}>Back online • Connected</Text>
        </Animated.View>
      </View>
    );
  }

  // 2. Minimized Compact Offline Pill (if user tapped collapse)
  if (minimized) {
    return (
      <View pointerEvents="box-none" style={[styles.container, { top: topOffset }]}>
        <Animated.View
          style={[
            styles.minimizedPill,
            { transform: [{ translateY: slideY }] },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setMinimized(false)}
            style={styles.minimizedInner}
          >
            <Animated.View style={[styles.liveDot, { opacity: dotPulse }]} />
            <Text style={styles.minimizedText}>You&apos;re offline • Tap to retry</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    );
  }

  // 3. Non-Blocking Top Floating Banner with Radar + Levitating Airplane Animation
  return (
    <View pointerEvents="box-none" style={[styles.container, { top: topOffset }]}>
      <Animated.View
        style={[
          styles.banner,
          {
            transform: [{ translateY: slideY }, { translateX: shakeX }],
          },
        ]}
      >
        {/* Left: Mini Radar + Floating Airplane Badge */}
        <View style={styles.heroMini}>
          <MiniRadarRing delay={0} active={isOffline && !minimized} />
          <MiniRadarRing delay={660} active={isOffline && !minimized} />
          <MiniRadarRing delay={1320} active={isOffline && !minimized} />

          <Animated.View
            style={[
              styles.iconBadge,
              {
                transform: [{ translateY: floatY }, { rotate: floatRotate }],
              },
            ]}
          >
            <Svg width={26} height={26} viewBox="0 0 64 64" fill="none">
              <Path
                d="M14 24C24 14 40 14 50 24"
                stroke="#2DD4BF"
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeDasharray="5 5"
              />
              <Path
                d="M21 31C27 25 37 25 43 31"
                stroke="#5EEAD4"
                strokeWidth={3.5}
                strokeLinecap="round"
              />
              <Path
                d="M46 37L35 40L28 52L24 51L27 41L19 42L16 46L13 45L15 39L13 33L16 32L19 36L27 37L24 27L28 26L35 38L46 41C48.2 41.5 48.2 36.5 46 37Z"
                fill="#FFFFFF"
              />
              <Line
                x1="15"
                y1="15"
                x2="49"
                y2="49"
                stroke="#F87171"
                strokeWidth={3.8}
                strokeLinecap="round"
              />
              <Circle cx="49" cy="17" r="4.5" fill="#F59E0B" />
            </Svg>
          </Animated.View>
        </View>

        {/* Center: Clean MNC Text */}
        <View style={styles.textCol}>
          <Text style={styles.bannerTitle} numberOfLines={1}>
            No Internet Connection
          </Text>
          <Text style={styles.bannerSub} numberOfLines={1}>
            {retrying ? 'Checking network...' : 'Waiting to reconnect'}
          </Text>
        </View>

        {/* Right: Retry Button + Collapse */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleRetry}
          style={styles.retryPill}
        >
          {retrying ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.retryPillText}>Retry</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setMinimized(true)}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
          style={styles.closeBtn}
        >
          <Ionicons name="chevron-up" size={16} color="#94A3B8" />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 9999,
    alignItems: 'center',
  },
  banner: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: '#0F172A',
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.28)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 14,
  },
  heroMini: {
    width: 50,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  radarRing: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: '#14B8A6',
    backgroundColor: 'rgba(20, 184, 166, 0.14)',
  },
  iconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#042F2E',
    borderWidth: 1.5,
    borderColor: '#2DD4BF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textCol: {
    flex: 1,
    justifyContent: 'center',
    marginRight: 8,
  },
  bannerTitle: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  bannerSub: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '500',
    marginTop: 1,
  },
  retryPill: {
    backgroundColor: '#0D9488',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 12,
    minWidth: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryPillText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  closeBtn: {
    marginLeft: 6,
    padding: 4,
  },
  minimizedPill: {
    backgroundColor: '#0F172A',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.25)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 10,
  },
  minimizedInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 15,
    gap: 8,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F59E0B',
  },
  minimizedText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  backOnlinePill: {
    backgroundColor: '#059669',
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 16,
    gap: 8,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  backOnlineText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
