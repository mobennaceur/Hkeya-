import { Easing, FadeIn, FadeOut, useReducedMotion, withTiming } from 'react-native-reanimated';

import { motion } from './tokens';

const easeOut = Easing.bezier(...motion.enter);
const easeIn = Easing.bezier(...motion.exit);

export const enterTo = (value: number, duration: number = motion.base) =>
  withTiming(value, { duration, easing: easeOut });

export const fadeIn = FadeIn.duration(motion.base).easing(easeOut);
export const fadeOut = FadeOut.duration(motion.quick).easing(easeIn);

export { useReducedMotion };
