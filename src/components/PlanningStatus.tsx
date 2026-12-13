import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';
import { useReducedMotion } from './Look';

const DOTS = 24;
const PLANE_WIDTH = 22;

/**
 * Shown under the button while a plan is being made, so a long wait doesn't look stuck: a small plane flies along
 * a dotted path, with the seconds counting up. AI plans (logged in) usually take under a minute; the online server
 * can also need about a minute to wake up after being idle. Mount it only while loading: the timer starts from
 * zero each time. When the device asks for less motion the plane stays still.
 */
export function PlanningStatus(props: { aiPlan: boolean }) {
  const [seconds, setSeconds] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);
  const [flight] = useState(() => new Animated.Value(0));
  const reduced = useReducedMotion();

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (reduced || trackWidth === 0) return;
    const loop = Animated.loop(
      Animated.timing(flight, {
        toValue: 1,
        duration: 2800,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: Platform.OS !== 'web',
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [flight, reduced, trackWidth]);

  const message = props.aiPlan
    ? 'Writing your day-by-day plan with AI. This usually takes under a minute.'
    : 'Getting your sample plan…';
  const stillWorking =
    seconds >= 60
      ? 'Still working. If the server was asleep, it can take an extra minute to wake up.'
      : null;

  const travel = Math.max(0, trackWidth - PLANE_WIDTH);
  const planeX = reduced
    ? travel / 2
    : flight.interpolate({ inputRange: [0, 1], outputRange: [0, travel] });

  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <View style={styles.track} onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)} aria-hidden>
        <View style={styles.dots}>
          {Array.from({ length: DOTS }, (_, i) => (
            <View key={i} style={styles.dot} />
          ))}
        </View>
        <Animated.Text style={[styles.plane, { transform: [{ translateX: planeX }] }]}>{'✈︎'}</Animated.Text>
      </View>
      <Text style={styles.message}>{message}</Text>
      {stillWorking ? <Text style={styles.message}>{stillWorking}</Text> : null}
      <Text style={styles.elapsed}>{seconds}s</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: '#FFF1E8',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FAD9C6',
    padding: 12,
    marginBottom: 16,
    gap: 4,
  },
  track: { height: 26, justifyContent: 'center', marginBottom: 4 },
  dots: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.flightPath },
  plane: {
    position: 'absolute',
    left: 0,
    width: PLANE_WIDTH,
    fontSize: 20,
    lineHeight: 24,
    textAlign: 'center',
    color: colors.button,
  },
  message: { color: '#6B3A1F', fontSize: 14 },
  elapsed: { color: '#9A6A50', fontSize: 13, fontVariant: ['tabular-nums'] },
});
