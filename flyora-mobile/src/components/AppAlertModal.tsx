import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Shadows } from '../constants/theme';

import { fontScale, scale } from '../constants/responsive';

const { width } = Dimensions.get('window');

export type AlertType = 'success' | 'error' | 'warning' | 'info' | 'confirm';

export interface AlertButton {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export interface AlertOptions {
  title: string;
  message: string;
  type?: AlertType;
  buttons?: AlertButton[];
  autoCloseTime?: number;
}

interface AlertContextType {
  showAlert: (options: AlertOptions) => void;
  showSuccess: (title: string, message: string, onDone?: () => void) => void;
  showError: (title: string, message: string, onRetry?: () => void) => void;
  showWarning: (title: string, message: string) => void;
  showConfirm: (
    title: string,
    message: string,
    onConfirm: () => void,
    confirmText?: string,
    cancelText?: string,
    isDestructive?: boolean
  ) => void;
  hideAlert: () => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

// Standalone global ref for drop-in Alert replacement across any screen/service
export class AppAlert {
  private static alertInstance: AlertContextType | null = null;

  static setInstance(instance: AlertContextType) {
    AppAlert.alertInstance = instance;
  }

  static alert(
    title: string,
    message?: string,
    buttons?: AlertButton[],
    options?: { cancelable?: boolean; type?: AlertType }
  ) {
    if (AppAlert.alertInstance) {
      AppAlert.alertInstance.showAlert({
        title,
        message: message || '',
        buttons: buttons && buttons.length > 0 ? buttons : [{ text: 'OK', style: 'default' }],
        type: options?.type || (title.toLowerCase().includes('error') || title.toLowerCase().includes('fail') ? 'error' : title.toLowerCase().includes('success') ? 'success' : 'info'),
      });
    } else {
      console.log(`[AppAlert] ${title}: ${message}`);
    }
  }

  static success(title: string, message: string, onDone?: () => void) {
    AppAlert.alertInstance?.showSuccess(title, message, onDone);
  }

  static error(title: string, message: string, onRetry?: () => void) {
    AppAlert.alertInstance?.showError(title, message, onRetry);
  }

  static warning(title: string, message: string) {
    AppAlert.alertInstance?.showWarning(title, message);
  }

  static confirm(
    title: string,
    message: string,
    onConfirm: () => void,
    confirmText = 'Confirm',
    cancelText = 'Cancel',
    isDestructive = false
  ) {
    AppAlert.alertInstance?.showConfirm(title, message, onConfirm, confirmText, cancelText, isDestructive);
  }
}

export const AlertProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [visible, setVisible] = useState(false);
  const [config, setConfig] = useState<AlertOptions>({
    title: '',
    message: '',
    type: 'success',
    buttons: [{ text: 'OK', style: 'default' }],
  });

  // Animations
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const timerRef = useRef<any>(null);

  const hideAlert = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    Animated.parallel([
      Animated.timing(scaleAnim, {
        toValue: 0.88,
        duration: 160,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setVisible(false);
    });
  }, [scaleAnim, opacityAnim]);

  const showAlert = useCallback(
    (options: AlertOptions) => {
      if (timerRef.current) clearTimeout(timerRef.current);

      setConfig({
        title: options.title,
        message: options.message,
        type: options.type || 'info',
        buttons: options.buttons || [{ text: 'Done', style: 'default' }],
      });

      setVisible(true);

      // Reset and trigger entrance animation with smooth spring physics
      scaleAnim.setValue(0.75);
      opacityAnim.setValue(0);
      pulseAnim.setValue(1);

      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 6.5,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();

      // Soft icon pulse
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.spring(pulseAnim, {
          toValue: 1,
          friction: 4,
          useNativeDriver: true,
        }),
      ]).start();

      if (options.autoCloseTime) {
        timerRef.current = setTimeout(() => {
          hideAlert();
        }, options.autoCloseTime);
      }
    },
    [scaleAnim, opacityAnim, pulseAnim, hideAlert]
  );

  const showSuccess = useCallback(
    (title: string, message: string, onDone?: () => void) => {
      showAlert({
        title,
        message,
        type: 'success',
        buttons: [
          {
            text: 'Great, Continue',
            style: 'default',
            onPress: onDone,
          },
        ],
      });
    },
    [showAlert]
  );

  const showError = useCallback(
    (title: string, message: string, onRetry?: () => void) => {
      showAlert({
        title,
        message,
        type: 'error',
        buttons: onRetry
          ? [
              { text: 'Dismiss', style: 'cancel' },
              { text: 'Try Again', style: 'default', onPress: onRetry },
            ]
          : [{ text: 'Understood', style: 'default' }],
      });
    },
    [showAlert]
  );

  const showWarning = useCallback(
    (title: string, message: string) => {
      showAlert({
        title,
        message,
        type: 'warning',
        buttons: [{ text: 'OK', style: 'default' }],
      });
    },
    [showAlert]
  );

  const showConfirm = useCallback(
    (
      title: string,
      message: string,
      onConfirm: () => void,
      confirmText = 'Confirm',
      cancelText = 'Cancel',
      isDestructive = false
    ) => {
      showAlert({
        title,
        message,
        type: 'confirm',
        buttons: [
          {
            text: cancelText,
            style: 'cancel',
          },
          {
            text: confirmText,
            style: isDestructive ? 'destructive' : 'default',
            onPress: onConfirm,
          },
        ],
      });
    },
    [showAlert]
  );

  // Link AppAlert static helper
  useEffect(() => {
    AppAlert.setInstance({
      showAlert,
      showSuccess,
      showError,
      showWarning,
      showConfirm,
      hideAlert,
    });
  }, [showAlert, showSuccess, showError, showWarning, showConfirm, hideAlert]);

  // Meta & Google-Style Minimal Theme Configuration
  const hasDestructiveBtn = config.buttons?.some((b) => b.style === 'destructive');
  const getTheme = () => {
    if (hasDestructiveBtn || config.type === 'error') {
      return {
        icon: hasDestructiveBtn ? 'alert-circle-outline' : 'close-circle-outline',
        ringBg: '#FEF2F2',
        ringBorder: '#FECACA',
        iconColor: '#EF4444',
        primaryColor: '#EF4444',
      };
    }
    switch (config.type) {
      case 'success':
        return {
          icon: 'checkmark-circle-outline',
          ringBg: '#ECFDF5',
          ringBorder: '#A7F3D0',
          iconColor: '#059669',
          primaryColor: '#089A8D',
        };
      case 'warning':
        return {
          icon: 'warning-outline',
          ringBg: '#FFFBEB',
          ringBorder: '#FDE68A',
          iconColor: '#D97706',
          primaryColor: '#D97706',
        };
      case 'confirm':
        return {
          icon: 'help-circle-outline',
          ringBg: '#E6FAF6',
          ringBorder: '#99F6E4',
          iconColor: '#089A8D',
          primaryColor: '#089A8D',
        };
      case 'info':
      default:
        return {
          icon: 'information-circle-outline',
          ringBg: '#E6FAF6',
          ringBorder: '#99F6E4',
          iconColor: '#089A8D',
          primaryColor: '#089A8D',
        };
    }
  };

  const theme = getTheme();

  return (
    <AlertContext.Provider
      value={{
        showAlert,
        showSuccess,
        showError,
        showWarning,
        showConfirm,
        hideAlert,
      }}
    >
      {children}

      <Modal
        visible={visible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={hideAlert}
      >
        <View style={styles.backdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={hideAlert}
          />

          <Animated.View
            style={[
              styles.modalCard,
              {
                opacity: opacityAnim,
                transform: [{ scale: scaleAnim }],
              },
            ]}
          >
            {/* Clean Meta / Google Style Icon Ring */}
            <Animated.View
              style={[
                styles.iconRing,
                {
                  backgroundColor: theme.ringBg,
                  borderColor: theme.ringBorder,
                  transform: [{ scale: pulseAnim }],
                },
              ]}
            >
              <Ionicons name={theme.icon as any} size={scale(26)} color={theme.iconColor} />
            </Animated.View>

            {/* Title & Body */}
            <Text style={[styles.modalTitle, { fontSize: fontScale(18.5) }]}>{config.title}</Text>
            {!!config.message && (
              <Text style={[styles.modalMessage, { fontSize: fontScale(13.5) }]}>{config.message}</Text>
            )}

            {/* Clean Meta / Google Style Action Pills */}
            <View style={styles.buttonsContainer}>
              {config.buttons?.map((btn, index) => {
                const isCancel = btn.style === 'cancel';
                const isDestructive = btn.style === 'destructive';

                if (isCancel) {
                  return (
                    <TouchableOpacity
                      key={index}
                      style={styles.cancelBtn}
                      activeOpacity={0.8}
                      onPress={() => {
                        hideAlert();
                        btn.onPress?.();
                      }}
                    >
                      <Text
                        style={[styles.cancelBtnText, { fontSize: fontScale(14) }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.82}
                      >
                        {btn.text}
                      </Text>
                    </TouchableOpacity>
                  );
                }

                return (
                  <TouchableOpacity
                    key={index}
                    style={[
                      styles.primaryBtn,
                      {
                        backgroundColor: isDestructive ? '#EF4444' : theme.primaryColor,
                      },
                    ]}
                    activeOpacity={0.85}
                    onPress={() => {
                      hideAlert();
                      btn.onPress?.();
                    }}
                  >
                    <Text
                      style={[styles.primaryBtnText, { fontSize: fontScale(14) }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.82}
                    >
                      {btn.text}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Animated.View>
        </View>
      </Modal>
    </AlertContext.Provider>
  );
};

export const useAppAlert = () => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error('useAppAlert must be used within an AlertProvider');
  }
  return context;
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 16, 15, 0.56)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scale(24),
  },
  modalCard: {
    width: '100%',
    maxWidth: Math.min(width - 48, 340),
    backgroundColor: '#FFFFFF',
    borderRadius: scale(28),
    paddingTop: scale(24),
    paddingBottom: scale(20),
    paddingHorizontal: scale(22),
    alignItems: 'center',
    ...Shadows.cardHover,
  },
  iconRing: {
    width: scale(56),
    height: scale(56),
    borderRadius: scale(28),
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: scale(14),
  },
  modalTitle: {
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: scale(8),
    letterSpacing: -0.3,
  },
  modalMessage: {
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'center',
    lineHeight: scale(19.5),
    marginBottom: scale(20),
    paddingHorizontal: scale(4),
  },
  buttonsContainer: {
    width: '100%',
    flexDirection: 'row',
    gap: scale(10),
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtn: {
    flex: 1,
    minWidth: 0,
    paddingVertical: scale(13),
    paddingHorizontal: scale(10),
    borderRadius: scale(16),
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontWeight: '700',
    color: '#334155',
  },
  primaryBtn: {
    flex: 1,
    minWidth: 0,
    paddingVertical: scale(13),
    paddingHorizontal: scale(10),
    borderRadius: scale(16),
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryBtnText: {
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
