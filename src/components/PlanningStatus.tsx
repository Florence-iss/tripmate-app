import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { GlobeFlight } from './GlobeFlight';

/**
 * Shown under the button while a plan is being made, so a long wait doesn't look stuck: a plane circles a globe,
 * with the seconds counting up. AI plans (logged in) usually take under a minute; the online server can also need
 * about a minute to wake up after being idle. Mount it only while loading: the timer starts from zero each time.
 */
export function PlanningStatus(props: { aiPlan: boolean }) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const message = props.aiPlan
    ? 'Writing your day-by-day plan with AI. This usually takes under a minute.'
    : 'Getting your sample plan…';
  const stillWorking =
    seconds >= 60
      ? 'Still working. If the server was asleep, it can take an extra minute to wake up.'
      : null;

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
