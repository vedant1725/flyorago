import React, { useEffect, useRef } from 'react';
import { Animated, View, StyleSheet, ViewStyle } from 'react-native';

interface SkeletonBoxProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export const SkeletonBox: React.FC<SkeletonBoxProps> = ({
  width = '100%',
  height = 16,
  borderRadius = 8,
  style,
}) => {
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.8,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.4,
          duration: 850,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: '#E2E8F0',
          opacity: pulse,
        },
        style,
      ]}
    />
  );
};

export const SkeletonCard: React.FC = () => (
  <View style={styles.card}>
    <View style={styles.row}>
      <SkeletonBox width="62%" height={18} borderRadius={6} />
      <SkeletonBox width={70} height={22} borderRadius={10} />
    </View>
    <SkeletonBox width="80%" height={14} borderRadius={6} style={{ marginTop: 10 }} />
    <View style={[styles.row, { marginTop: 14 }]}>
      <SkeletonBox width="40%" height={14} borderRadius={6} />
      <SkeletonBox width="35%" height={14} borderRadius={6} />
    </View>
    <SkeletonBox width="100%" height={36} borderRadius={10} style={{ marginTop: 14 }} />
  </View>
);

export const SkeletonList: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <View>
    {Array.from({ length: count }).map((_, idx) => (
      <SkeletonCard key={idx} />
    ))}
  </View>
);

export const SkeletonChatList: React.FC<{ count?: number }> = ({ count = 5 }) => (
  <View>
    {Array.from({ length: count }).map((_, idx) => (
      <View key={idx} style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
        <SkeletonBox width={46} height={46} borderRadius={23} />
        <View style={{ flex: 1, gap: 8 }}>
          <View style={styles.row}>
            <SkeletonBox width="52%" height={15} borderRadius={6} />
            <SkeletonBox width={44} height={12} borderRadius={6} />
          </View>
          <SkeletonBox width="78%" height={12} borderRadius={6} />
        </View>
      </View>
    ))}
  </View>
);

export const SkeletonWalletList: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <View>
    {Array.from({ length: count }).map((_, idx) => (
      <View key={idx} style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }]}>
        <SkeletonBox width={38} height={38} borderRadius={12} />
        <View style={{ flex: 1, gap: 6 }}>
          <SkeletonBox width="58%" height={14} borderRadius={6} />
          <SkeletonBox width="38%" height={11} borderRadius={6} />
        </View>
        <SkeletonBox width={64} height={16} borderRadius={6} />
      </View>
    ))}
  </View>
);

export const SkeletonDetailView: React.FC = () => (
  <View style={{ gap: 12 }}>
    <View style={styles.card}>
      <SkeletonBox width="45%" height={14} borderRadius={6} />
      <SkeletonBox width="85%" height={22} borderRadius={8} style={{ marginTop: 10 }} />
      <SkeletonBox width="65%" height={14} borderRadius={6} style={{ marginTop: 8 }} />
    </View>
    <View style={[styles.card, { flexDirection: 'row', gap: 10 }]}>
      <SkeletonBox width="48%" height={56} borderRadius={12} />
      <SkeletonBox width="48%" height={56} borderRadius={12} />
    </View>
    <View style={styles.card}>
      <SkeletonBox width="40%" height={14} borderRadius={6} />
      <SkeletonBox width="100%" height={44} borderRadius={10} style={{ marginTop: 12 }} />
    </View>
  </View>
);

export const SkeletonTrustScore: React.FC = () => (
  <View style={{ gap: 14 }}>
    <View style={[styles.card, { alignItems: 'center', paddingVertical: 22 }]}>
      <View style={[styles.row, { width: '100%', marginBottom: 18 }]}>
        <SkeletonBox width="38%" height={22} borderRadius={11} />
        <SkeletonBox width="34%" height={22} borderRadius={11} />
      </View>
      <SkeletonBox width={140} height={140} borderRadius={70} />
      <SkeletonBox width="55%" height={14} borderRadius={6} style={{ marginTop: 14 }} />
    </View>
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <SkeletonBox width="31%" height={68} borderRadius={14} />
      <SkeletonBox width="31%" height={68} borderRadius={14} />
      <SkeletonBox width="31%" height={68} borderRadius={14} />
    </View>
    <View style={[styles.card, { gap: 12 }]}>
      <SkeletonBox width="48%" height={16} borderRadius={6} />
      <SkeletonBox width="100%" height={44} borderRadius={10} />
      <SkeletonBox width="100%" height={44} borderRadius={10} />
      <SkeletonBox width="100%" height={44} borderRadius={10} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
