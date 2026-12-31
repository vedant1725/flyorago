import React, { useEffect, useRef } from 'react';
import {
  Animated,
  PanResponder,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Shadows } from '../constants/theme';
import { fontScale, scale, verticalScale } from '../constants/responsive';

interface FloatingChatFabProps {
  unreadCount?: number;
  onPress: () => void;
}

const FAB_SIZE = scale(60);
const EDGE_MARGIN = scale(14);

export const FloatingChatFab: React.FC<FloatingChatFabProps> = ({
  unreadCount = 0,
  onPress,
}) => {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const bottomClearance = Math.max(insets.bottom, 8) + verticalScale(72);
  const minX = EDGE_MARGIN;
  const maxX = Math.max(EDGE_MARGIN, screenWidth - FAB_SIZE - EDGE_MARGIN);
  const minY = Math.max(insets.top + 12, verticalScale(20));
  const maxY = Math.max(minY, screenHeight - bottomClearance - FAB_SIZE);

  const boundsRef = useRef({ minX, maxX, minY, maxY });
  boundsRef.current = { minX, maxX, minY, maxY };

  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;

  const currentPos = useRef({ x: maxX, y: maxY });
  const dragStartPos = useRef({ x: maxX, y: maxY });
  const hasInitialized = useRef(false);

  const pan = useRef(new Animated.ValueXY({ x: maxX, y: maxY })).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!hasInitialized.current) {
      hasInitialized.current = true;
      currentPos.current = { x: maxX, y: maxY };
      pan.setValue({ x: maxX, y: maxY });
      return;
    }
    const clampedX = Math.min(Math.max(currentPos.current.x, minX), maxX);
    const clampedY = Math.min(Math.max(currentPos.current.y, minY), maxY);
    currentPos.current = { x: clampedX, y: clampedY };
    pan.setValue({ x: clampedX, y: clampedY });
  }, [maxX, maxY, minX, minY, pan]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        dragStartPos.current = { ...currentPos.current };
        Animated.spring(scaleAnim, {
          toValue: 1.07,
          tension: 260,
          friction: 16,
          useNativeDriver: true,
        }).start();
      },
      onPanResponderMove: (_, gestureState) => {
        const b = boundsRef.current;
        const nextX = Math.min(
          Math.max(dragStartPos.current.x + gestureState.dx, b.minX),
          b.maxX
        );
        const nextY = Math.min(
          Math.max(dragStartPos.current.y + gestureState.dy, b.minY),
          b.maxY
        );
        currentPos.current = { x: nextX, y: nextY };
        pan.setValue({ x: nextX, y: nextY });
      },
      onPanResponderRelease: (_, gestureState) => {
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 220,
          friction: 14,
          useNativeDriver: true,
        }).start();

        const isTap =
          Math.abs(gestureState.dx) < 6 && Math.abs(gestureState.dy) < 6;
        if (isTap) {
          onPressRef.current();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 220,
          friction: 14,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      accessibilityRole="button"
      accessibilityLabel="Messages"
      style={[
        styles.fabContainer,
        {
          transform: [
            { translateX: pan.x },
            { translateY: pan.y },
            { scale: scaleAnim },
          ],
        },
      ]}
    >
      <LinearGradient
        colors={['#0D9488', '#065F56']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.fabCircle}
      >
        <Ionicons name="chatbubble-ellipses" size={27} color="#FFFFFF" />
      </LinearGradient>

      {unreadCount > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </Text>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  fabContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: FAB_SIZE,
    height: FAB_SIZE,
    zIndex: 950,
    ...Shadows.cardHover,
  },
  fabCircle: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    minWidth: scale(21),
    height: scale(21),
    borderRadius: scale(10.5),
    paddingHorizontal: 5,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    fontSize: fontScale(10),
    fontWeight: '900',
    color: '#FFFFFF',
  },
});
