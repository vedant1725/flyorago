import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Animated, Text, View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type ToastType = 'success' | 'error' | 'info';

interface ToastPayload {
  type: ToastType;
  title: string;
  message?: string;
}

type ToastListener = (payload: ToastPayload) => void;
const listeners = new Set<ToastListener>();

export function showAppToast(type: ToastType, title: string, message?: string) {
  listeners.forEach((fn) => fn({ type, title, message }));
}

export const GlobalTopToast: React.FC = () => {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const slideAnim = useRef(new Animated.Value(-130)).current;
  const timerRef = useRef<any>(null);

  const dismiss = useCallback(() => {
    Animated.timing(slideAnim, {
      toValue: -140,
      duration: 220,
      useNativeDriver: true,
    }).start(() => setToast(null));
  }, [slideAnim]);

  useEffect(() => {
    const handler: ToastListener = (payload) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setToast(payload);
      slideAnim.setValue(-130);
      Animated.spring(slideAnim, {
        toValue: 0,
        useNativeDriver: true,
        friction: 8,
        tension: 75,
      }).start();
      timerRef.current = setTimeout(dismiss, 3400);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [slideAnim, dismiss]);

  if (!toast) return null;

  const bg =
    toast.type === 'success' ? '#0F172A' : toast.type === 'error' ? '#991B1B' : '#042F2E';
  const iconName =
    toast.type === 'success'
      ? 'checkmark-circle'
      : toast.type === 'error'
      ? 'alert-circle'
      : 'information-circle';
  const iconColor =
    toast.type === 'success' ? '#2DD4BF' : toast.type === 'error' ? '#FCA5A5' : '#5EEAD4';

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          top: Math.max(insets.top, 12) + 8,
          backgroundColor: bg,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <TouchableOpacity activeOpacity={0.95} onPress={dismiss} style={styles.inner}>
        <Ionicons name={iconName} size={22} color={iconColor} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {toast.title}
          </Text>
          {toast.message ? (
            <Text style={styles.message} numberOfLines={2}>
              {toast.message}
            </Text>
          ) : null}
        </View>
        <Ionicons name="close" size={16} color="rgba(255,255,255,0.6)" />
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 99999,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(45, 212, 191, 0.3)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 12,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  message: {
    color: '#E2E8F0',
    fontSize: 12,
    marginTop: 2,
  },
});
