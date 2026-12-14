import { useState } from 'react';
import { Animated } from 'react-native';

// React Native Web does not export the native useAnimatedValue hook.
export function useAnimatedValue(initial: number) {
  return useState(() => new Animated.Value(initial))[0];
}
