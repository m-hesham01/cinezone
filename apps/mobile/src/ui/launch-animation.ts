import { useEffect } from 'react';
import { Platform } from 'react-native';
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
const LOGO_RISE = 48;
const CONTENT_RISE = 16;
/** The launch screen's logo is 140 wide on Android, which crops a bigger one, and 180 elsewhere. */
const LAUNCH_SCALE = Platform.OS === 'android' ? 140 / 180 : 1;

// Browsers have no launch screen to continue from. Phones play it once each time the app starts.
let isWaitingToPlay = Platform.OS !== 'web';

/**
 * Continues from the launch screen: its logo glides up from the centre, then the rest fades in.
 * Reanimated skips to the end for people who asked their phone for less motion.
 */
export function useLaunchAnimation() {
  const progress = useSharedValue(isWaitingToPlay ? 0 : 1);

  useEffect(() => {
    isWaitingToPlay = false;
    const glide = withTiming(1, { duration: DURATION_MS, easing: Easing.out(Easing.cubic) });
    progress.value = withDelay(DELAY_MS, glide);
  }, [progress]);

  const logo = useAnimatedStyle(() => ({
    transform: [
      { translateY: -LOGO_RISE * progress.value },
      { scale: interpolate(progress.value, [0, 1], [LAUNCH_SCALE, 1]) },
    ],
  }));
  const content = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.4, 1], [0, 1], 'clamp'),
    transform: [{ translateY: CONTENT_RISE * (1 - progress.value) }],
  }));
  return { logo, content };
}
