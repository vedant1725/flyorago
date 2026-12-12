import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import { resolveMediaUrl } from '../services/api';

interface UserAvatarProps {
  uri?: string | null;
  name?: string | null;
  size: number;
  fontSize?: number;
  backgroundColor?: string;
  textColor?: string;
  style?: StyleProp<ViewStyle>;
}

export function getInitials(name?: string | null, fallback = 'U'): string {
  const clean = (name || '').trim();
  if (!clean) return fallback;
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  uri,
  name,
  size,
  fontSize,
  backgroundColor = '#089A8D',
  textColor = '#FFFFFF',
  style,
}) => {
  const resolved = resolveMediaUrl(uri) || (typeof uri === 'string' && uri.startsWith('file://') ? uri : '');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [resolved]);

  const radius = size / 2;
  const computedFontSize = fontSize || Math.max(11, Math.round(size * 0.38));

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor,
        },
        style,
      ]}
    >
      {resolved && !imgFailed ? (
        <ExpoImage
          source={{ uri: resolved }}
          style={{ width: size, height: size, borderRadius: radius }}
          contentFit="cover"
          cachePolicy="memory-disk"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <Text style={[styles.initials, { fontSize: computedFontSize, color: textColor }]}>
          {getInitials(name)}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  initials: {
    fontWeight: '900',
  },
});
