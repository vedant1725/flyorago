import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing, Modal, Platform } from 'react-native';
import { Image as ExpoImage } from 'expo-image';

interface ActionIntroOverlayProps {
  visible: boolean;
  type: 'parcel' | 'flight';
  onComplete: () => void;
}

export const ActionIntroOverlay: React.FC<ActionIntroOverlayProps> = ({
  visible,
  type,
  onComplete,
}) => {
  const x = useRef(new Animated.Value(-160)).current;
  const y = useRef(new Animated.Value(type === 'flight' ? 80 : 20)).current;
  const scale = useRef(new Animated.Value(0.65)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;

  const startAnimation = () => {
    x.setValue(-160);
    y.setValue(type === 'flight' ? 80 : 20);
    scale.setValue(0.65);
    opacity.setValue(1);
    spin.setValue(0);

    const run = () => {
      const anim =
        type === 'parcel'
          ? Animated.sequence([
              Animated.parallel([
                Animated.spring(x, { toValue: 0, friction: 6, tension: 55, useNativeDriver: true }),
                Animated.spring(y, { toValue: 0, friction: 5, tension: 60, useNativeDriver: true }),
                Animated.spring(scale, { toValue: 1.25, friction: 5, tension: 65, useNativeDriver: true }),
                Animated.timing(spin, { toValue: 1, duration: 820, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
              ]),
              Animated.delay(260),
              Animated.timing(opacity, { toValue: 0, duration: 180, useNativeDriver: true }),
            ])
          : Animated.sequence([
              Animated.parallel([
                Animated.spring(x, { toValue: 0, friction: 6, tension: 52, useNativeDriver: true }),
                Animated.spring(y, { toValue: -8, friction: 6, tension: 52, useNativeDriver: true }),
                Animated.spring(scale, { toValue: 1.3, friction: 5, tension: 60, useNativeDriver: true }),
                Animated.timing(spin, { toValue: 1, duration: 750, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
              ]),
              Animated.delay(380),
              Animated.parallel([
                Animated.timing(x, { toValue: 190, duration: 280, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
                Animated.timing(y, { toValue: -110, duration: 280, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
                Animated.timing(opacity, { toValue: 0, duration: 240, useNativeDriver: true }),
              ]),
            ]);

      anim.start(({ finished }) => {
        if (finished) onComplete();
      });
    };

    if (Platform.OS === 'ios') {
      setTimeout(run, 120);
    } else {
      run();
    }
  };

  if (!visible) return null;

  const rotate = spin.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: type === 'parcel' ? ['0deg', '180deg', '360deg'] : ['12deg', '-6deg', '0deg'],
  });

  return (
    <Modal visible={visible} transparent statusBarTranslucent animationType="none" onShow={startAnimation}>
      <View style={styles.overlay}>
        <Animated.View
          style={{
            opacity,
            transform: [{ translateX: x }, { translateY: y }, { scale }, { rotate }],
          }}
        >
          <ExpoImage
            source={
              type === 'parcel'
                ? require('../../assets/images/parcel-3d-transparent.png')
                : require('../../assets/images/flight-3d-transparent.png')
            }
            style={{ width: 190, height: 190 }}
            contentFit="contain"
            priority="high"
            cachePolicy="memory-disk"
          />
        </Animated.View>
        <Text style={styles.caption}>
          {type === 'parcel' ? 'CREATING PARCEL REQUEST...' : 'PUBLISHING TRIP ROUTE...'}
        </Text>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(2, 16, 14, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  caption: {
    marginTop: 22,
    fontSize: 12,
    fontWeight: '800',
    color: '#5EEAD4',
    letterSpacing: 1.6,
  },
});
