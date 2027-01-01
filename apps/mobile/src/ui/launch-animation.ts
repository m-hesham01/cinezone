import { useLayoutEffect, useRef, type ComponentRef } from 'react';
import { Platform, useWindowDimensions, type View } from 'react-native';
import {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

const DELAY_MS = 250;
const DURATION_MS = 700;
const CONTENT_RISE = 16;
/** The launch screen's logo is 140 wide on Android, which crops a bigger one, and 180 elsewhere. */
const LAUNCH_SCALE = Platform.OS === 'android' ? 140 / 180 : 1;

// Browsers have no launch screen to continue from. Phones play it once each time the app starts.
let isWaitingToPlay = Platform.OS !== 'web';

/**
 * Continues from the launch screen: its logo glides from the centre to its place, then the rest
 * fades in. Reanimated skips to the end for people who asked their phone for less motion.
 */
export function useLaunchAnimation() {
  const logoRef = useRef<ComponentRef<typeof View>>(null);
  const { height: windowHeight } = useWindowDimensions();
  const progress = useSharedValue(isWaitingToPlay ? 0 : 1);
  /** How far below its place the logo starts. */
  const drop = useSharedValue(0);

  useLayoutEffect(() => {
    if (!isWaitingToPlay) return;
    isWaitingToPlay = false;
    // Measured before the first frame is drawn, so the logo never jumps.
    logoRef.current?.measureInWindow((_x, y, _width, height) => {
      drop.value = windowHeight / 2 - (y + height / 2);
    });
    const glide = withTiming(1, { duration: DURATION_MS, easing: Easing.out(Easing.cubic) });
    progress.value = withDelay(DELAY_MS, glide);
  }, [drop, progress, windowHeight]);

  const logo = useAnimatedStyle(() => ({
    transform: [
      { translateY: drop.value * (1 - progress.value) },
      { scale: interpolate(progress.value, [0, 1], [LAUNCH_SCALE, 1]) },
    ],
  }));
  const content = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.4, 1], [0, 1], 'clamp'),
    transform: [{ translateY: CONTENT_RISE * (1 - progress.value) }],
  }));
  return { logoRef, logo, content };
}
