import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { isServerAwake, wakeServer } from '../api';
import { GlobeFlight } from './GlobeFlight';

/**
 * Shown under the button while a plan is being made, so a long wait doesn't look stuck: a plane circles a globe,
 * with the seconds counting up. AI plans (logged in) usually take under a minute. If the online server hadn't
 * answered yet (it sleeps when idle and needs about a minute to start), it says so until the server is up.
 * Mount it only while loading: the timer starts from zero each time.
 */
export function PlanningStatus(props: { aiPlan: boolean }) {
  const [seconds, setSeconds] = useState(0);
  // Whether the server had answered before this plan started; if not, say we're waking it first
  const [waking, setWaking] = useState(() => !isServerAwake());

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!waking) return;
    let current = true;
    wakeServer().then((ok) => current && ok && setWaking(false));
    return () => {
      current = false;
    };
  }, [waking]);

  const message = waking
    ? 'Waking up the TripMate server first. It sleeps when nobody’s using it and takes about a minute to start.'
    : props.aiPlan
      ? 'Writing your day-by-day plan with AI. This usually takes under a minute.'
      : 'Getting your sample plan…';
  const stillWorking =
    !waking && seconds >= 60 ? 'Still working. Longer trips take longer to write; almost there.' : null;

  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      <GlobeFlight size={88} />
      <View style={styles.text}>
        <Text style={styles.message}>{message}</Text>
        {stillWorking ? <Text style={styles.message}>{stillWorking}</Text> : null}
        <Text style={styles.elapsed}>{seconds}s</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFF1E8',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FAD9C6',
    padding: 12,
    marginBottom: 16,
  },
  text: { flex: 1, gap: 4 },
  message: { color: '#6B3A1F', fontSize: 14 },
  elapsed: { color: '#9A6A50', fontSize: 13, fontVariant: ['tabular-nums'] },
});
