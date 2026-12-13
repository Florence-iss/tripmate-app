import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path } from 'react-native-svg';

import { colors } from '../theme';
import { useReducedMotion } from './Look';

// Drawn on a 120 × 120 grid: the globe in the middle, the plane's dotted orbit around it.
const C = 60; // centre
const ORBIT = 50;
const GLOBE = 30;
const LINE = 'rgba(217, 72, 15, 0.55)'; // globe lines, a softer sunset orange

/** A point on the orbit; angle in degrees, 0 = right, -90 = top (clockwise as it grows). */
function onOrbit(angle: number) {
  const a = (angle * Math.PI) / 180;
  return { x: C + ORBIT * Math.cos(a), y: C + ORBIT * Math.sin(a) };
}

// The plane sits at the top of the orbit, flying clockwise (to the right); a short trail follows it.
const TRAIL_FROM = onOrbit(-140);
const TRAIL_TO = onOrbit(-100);
const TRAIL = `M ${TRAIL_FROM.x} ${TRAIL_FROM.y} A ${ORBIT} ${ORBIT} 0 0 1 ${TRAIL_TO.x} ${TRAIL_TO.y}`;

/** A small plane pointing right, on a 24 × 24 grid centred on (12, 12). */
const PLANE =
  'M21 12c0-.8-1-1.2-2-1.2h-5L9.5 4h-2l2.5 6.8H5.5L4 8.5H2.5l1 3.5-1 3.5H4l1.5-2.3H10L7.5 20h2l4.5-6.8h5c1 0 2-.4 2-1.2z';

/**
 * A sunset-orange plane circling a globe on a dotted path: TripMate's "planning your trip" animation.
 * Drawn in code (no image or animation file). The plane stays still when the device asks for less motion.
 */
export function GlobeFlight(props: { size?: number }) {
  const size = props.size ?? 96;
  const reduced = useReducedMotion();
  const [turn] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced) return;
    const loop = Animated.loop(
      Animated.timing(turn, {
        toValue: 1,
        duration: 3200,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== 'web',
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [turn, reduced]);

  const rotate = reduced ? '35deg' : turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={{ width: size, height: size }} aria-hidden>
      {/* The globe and the dotted orbit stay still */}
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Circle cx={C} cy={C} r={GLOBE + 6} fill="#FFE3D3" />
        <Circle cx={C} cy={C} r={ORBIT} fill="none" stroke={colors.flightPath} strokeWidth={2.5} strokeDasharray="0.5 6" strokeLinecap="round" />
        <Circle cx={C} cy={C} r={GLOBE} fill="#FFF8F3" stroke={LINE} strokeWidth={2.5} />
        <Ellipse cx={C} cy={C} rx={GLOBE * 0.55} ry={GLOBE} fill="none" stroke={LINE} strokeWidth={1.8} />
        <Ellipse cx={C} cy={C} rx={GLOBE * 0.15} ry={GLOBE} fill="none" stroke={LINE} strokeWidth={1.8} />
        <Line x1={C - GLOBE} y1={C} x2={C + GLOBE} y2={C} stroke={LINE} strokeWidth={1.8} />
        <Line x1={C - GLOBE * 0.87} y1={C - GLOBE / 2} x2={C + GLOBE * 0.87} y2={C - GLOBE / 2} stroke={LINE} strokeWidth={1.8} />
        <Line x1={C - GLOBE * 0.87} y1={C + GLOBE / 2} x2={C + GLOBE * 0.87} y2={C + GLOBE / 2} stroke={LINE} strokeWidth={1.8} />
      </Svg>

      {/* The plane and its trail turn around the centre */}
      <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
        <Svg width={size} height={size} viewBox="0 0 120 120">
          <Path d={TRAIL} fill="none" stroke={colors.button} strokeOpacity={0.35} strokeWidth={2.5} strokeLinecap="round" />
          <Path d={PLANE} fill={colors.button} transform={`translate(${C - 13}, ${C - ORBIT - 13}) scale(1.08)`} />
        </Svg>
      </Animated.View>
    </View>
  );
}
