import { Dimensions, PixelRatio, Platform, StatusBar } from 'react-native';

const getWindowDimensions = () => Dimensions.get('window');
const { width: INITIAL_WIDTH, height: INITIAL_HEIGHT } = getWindowDimensions();

// Standard design canvas base (iPhone 13 / 14 / modern Android typical width)
const BASE_WIDTH = 375;
const BASE_HEIGHT = 812;

/**
 * Scale horizontal size proportionally based on screen width (clamped for tiny phones & tablets)
 */
export const scale = (size: number): number => {
  const width = getWindowDimensions().width;
  const ratio = Math.min(Math.max(width / BASE_WIDTH, 0.8), 1.35);
  const newSize = size * ratio;
  return Math.round(PixelRatio.roundToNearestPixel(newSize));
};

/**
 * Scale vertical size proportionally based on screen height (clamped for compact & tall devices)
 */
export const verticalScale = (size: number): number => {
  const height = getWindowDimensions().height;
  const ratio = Math.min(Math.max(height / BASE_HEIGHT, 0.82), 1.3);
  const newSize = size * ratio;
  return Math.round(PixelRatio.roundToNearestPixel(newSize));
};

/**
 * Moderate scale with factor to prevent over-stretching on tablets or large screens
 */
export const moderateScale = (size: number, factor = 0.5): number => {
  return Math.round(size + (scale(size) - size) * factor);
};

/**
 * Responsive font scaler that prevents OS font-size double-scaling while staying readable on every phone
 */
export const fontScale = (size: number): number => {
  const nativeFontRatio = Math.max(PixelRatio.getFontScale() || 1, 0.85);
  // React Native <Text> applies nativeFontRatio at render time; normalize so rendered size stays in [0.90, 1.10]
  const cappedTargetRatio = Math.min(Math.max(nativeFontRatio, 0.9), 1.1);
  return Math.round(((moderateScale(size, 0.32) * cappedTargetRatio) / nativeFontRatio) * 10) / 10;
};

export const SCREEN = {
  width: INITIAL_WIDTH,
  height: INITIAL_HEIGHT,
  isSmallDevice: INITIAL_WIDTH < 375,
  isMediumDevice: INITIAL_WIDTH >= 375 && INITIAL_WIDTH < 414,
  isLargeDevice: INITIAL_WIDTH >= 414 && INITIAL_WIDTH < 768,
  isTablet: INITIAL_WIDTH >= 768,
};

/**
 * Universal safe top header padding helper
 * Guarantees that headers never clip under camera punch holes, dynamic islands, or notches
 */
export const getSafeHeaderPaddingTop = (insetsTop = 0): number => {
  if (insetsTop > 0) {
    return insetsTop + 10;
  }
  if (Platform.OS === 'android') {
    return (StatusBar.currentHeight || 28) + 12;
  }
  return SCREEN.isSmallDevice ? 44 : 54;
};

/**
 * Universal safe bottom navigation padding helper
 */
export const getSafeBottomPadding = (insetsBottom = 0, defaultPad = 12): number => {
  if (insetsBottom > 0) {
    return Math.max(insetsBottom, defaultPad);
  }
  return Platform.OS === 'ios' ? 22 : defaultPad;
};
