import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Easing,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

interface FlightSentModalProps {
  visible: boolean;
  onClose: () => void;
  travelerName?: string;
  routeLabel?: string;
}

export const FlightSentModal: React.FC<FlightSentModalProps> = ({
  visible,
  onClose,
  travelerName = 'Verified Traveler',
  routeLabel = 'Direct Route',
}) => {
  const [showCard, setShowCard] = useState(false);

  const planeX = useRef(new Animated.Value(-200)).current;
  const planeY = useRef(new Animated.Value(90)).current;
  const planeScale = useRef(new Animated.Value(0.65)).current;
  const planeOpacity = useRef(new Animated.Value(0)).current;
  const planeTilt = useRef(new Animated.Value(0)).current;

  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.8)).current;
  const badgeScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      setShowCard(false);
      planeX.setValue(-200);
      planeY.setValue(90);
      planeScale.setValue(0.65);
      planeOpacity.setValue(0);
      planeTilt.setValue(0);
      cardOpacity.setValue(0);
      cardScale.setValue(0.8);
      badgeScale.setValue(0);

      // Phase 1: Transparent 3D Airplane flies across center -> fades out
      Animated.sequence([
        Animated.parallel([
          Animated.timing(planeOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
          Animated.timing(planeX, { toValue: 0, duration: 680, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          Animated.timing(planeY, { toValue: -12, duration: 680, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          Animated.spring(planeScale, { toValue: 1.25, friction: 6, tension: 60, useNativeDriver: true }),
          Animated.timing(planeTilt, { toValue: 1, duration: 680, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        ]),
        Animated.delay(320),
        Animated.parallel([
          Animated.timing(planeX, { toValue: 190, duration: 300, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          Animated.timing(planeY, { toValue: -110, duration: 300, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
          Animated.timing(planeOpacity, { toValue: 0, duration: 260, useNativeDriver: true }),
        ]),
      ]).start(({ finished }) => {
        if (!finished) return;
        // Phase 2: Reveal Request Sent confirmation popup
        setShowCard(true);
        Animated.parallel([
          Animated.timing(cardOpacity, { toValue: 1, duration: 260, useNativeDriver: true }),
          Animated.spring(cardScale, { toValue: 1, friction: 7, tension: 75, useNativeDriver: true }),
          Animated.spring(badgeScale, { toValue: 1, friction: 5, tension: 90, useNativeDriver: true }),
        ]).start();
      });
    } else {
      setShowCard(false);
    }
  }, [visible]);

  const tiltDeg = planeTilt.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['12deg', '-6deg', '0deg'],
  });

  if (!visible) return null;

  return (
    <View style={[styles.overlay, { ...StyleSheet.absoluteFillObject, zIndex: 99999, elevation: 99 }]}>
      <View style={styles.backdrop} />

        {!showCard ? (
          <Animated.View
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              opacity: planeOpacity,
              transform: [
                { translateX: planeX },
                { translateY: planeY },
                { scale: planeScale },
                { rotate: tiltDeg },
              ],
            }}
          >
            <ExpoImage
              source={require('../../assets/images/flight-3d-transparent.png')}
              style={{ width: 185, height: 185 }}
              contentFit="contain"
              priority="high"
              cachePolicy="memory-disk"
            />
          </Animated.View>
        ) : (
          <Animated.View
            style={[
              styles.card,
              { opacity: cardOpacity, transform: [{ scale: cardScale }] },
            ]}
          >
            <LinearGradient
              colors={['#042F2E', '#064E3B', '#0D9488']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.cardHeader}
            >
              <Animated.View style={[styles.badge, { transform: [{ scale: badgeScale }] }]}>
                <Ionicons name="paper-plane" size={32} color="#FFFFFF" />
              </Animated.View>
              <Text style={styles.heading}>Request Sent!</Text>
              <Text style={styles.sub}>
                Your parcel request is on its way to {travelerName}.
              </Text>
            </LinearGradient>

            <View style={styles.cardBody}>
              <View style={styles.infoBox}>
                <Text style={styles.infoLabel}>TRAVELER</Text>
                <Text style={styles.infoValue} numberOfLines={1}>{travelerName}</Text>
                <Text style={[styles.infoLabel, { marginTop: 10 }]}>ROUTE</Text>
                <Text style={styles.infoValue} numberOfLines={1}>{routeLabel}</Text>
              </View>

              <TouchableOpacity style={styles.doneBtn} onPress={onClose} activeOpacity={0.88}>
                <Text style={styles.doneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}
      </View>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(2, 24, 22, 0.82)' },
  card: { width: '100%', maxWidth: 350, backgroundColor: '#FFFFFF', borderRadius: 24, overflow: 'hidden', elevation: 14 },
  cardHeader: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 20 },
  badge: { width: 68, height: 68, borderRadius: 34, backgroundColor: 'rgba(255,255,255,0.18)', borderWidth: 2, borderColor: '#5EEAD4', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  heading: { fontSize: 21, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.3 },
  sub: { fontSize: 13, color: '#CCFBF1', textAlign: 'center', marginTop: 4 },
  cardBody: { padding: 18, gap: 14 },
  infoBox: { backgroundColor: '#F8FAFC', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  infoLabel: { fontSize: 10, fontWeight: '700', color: '#64748B', letterSpacing: 0.5 },
  infoValue: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  doneBtn: { backgroundColor: '#0D9488', borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  doneBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
});
