import { useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { colors } from '../theme';

const useNativeDriver = Platform.OS !== 'web';

/** True when the device asks for less motion (then nothing slides or flies). */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => active && setReduced(on))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      sub?.remove();
    };
  }, []);
  return reduced;
}

/** Dots along a gentle climb, in a 0–1 box: x left to right, y 0 = top. */
const PATH_DOTS = Array.from({ length: 15 }, (_, i) => {
  const t = i / 14;
  return { x: t, y: 0.95 - t ** 1.6 * 0.8 };
});

/**
 * The sunset sky band behind the top of every page: a warm peach glow fading into the cream page, with a faint
 * dotted flight path and a small plane. Drawn in code (no image to load). Sits behind the content.
 */
export function SkyBand() {
  return (
    <View style={styles.band} pointerEvents="none" aria-hidden>
      <LinearGradient
        colors={[colors.skyTop, colors.skyMiddle, colors.page]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.pathBox}>
        {PATH_DOTS.map((d, i) => (
          <View key={i} style={[styles.dot, { left: `${d.x * 100}%`, top: `${d.y * 100}%` }]} />
        ))}
        <Text style={styles.plane}>{'✈︎'}</Text>
      </View>
    </View>
  );
}

/**
 * Fades and slides its content up into place. `order` staggers a list (each item a little later than the one
 * before). Shows straight away, without motion, when the device asks for less motion.
 */
export function Appear(props: { order?: number; children: ReactNode }) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 380,
      delay: Math.min(props.order ?? 0, 8) * 70,
      easing: Easing.out(Easing.cubic),
      useNativeDriver,
    });
    animation.start();
    return () => animation.stop();
    // Runs once, when the content first appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (reduced) return <View>{props.children}</View>;
  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
      }}
    >
      {props.children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', top: 0, left: 0, right: 0, height: 300 },
  // The flight path sits between the TripMate title and the menu button
  pathBox: { position: 'absolute', top: 22, height: 36, left: '40%', width: '34%', maxWidth: 240 },
  dot: { position: 'absolute', width: 4, height: 4, borderRadius: 2, backgroundColor: colors.flightPath },
  plane: {
    position: 'absolute',
    right: -24,
    top: -12,
    fontSize: 20,
    color: 'rgba(217, 72, 15, 0.45)',
    transform: [{ rotate: '-28deg' }],
  },
});
