import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { askForMorePlans } from '../api';
import { colors } from '../theme';

/**
 * True when a plan's notice says the AI plans ran out (the backend's limit messages in PlanServiceImpl.aiRefusal;
 * the older "today's" wording too), not when it's a sample for logged-out people or because Google was down.
 */
export function isLimitNotice(notice: string | null) {
  return (
    notice !== null &&
    /AI plans for the last 24 hours|AI plans are all used for now|today's \d+ AI plans|AI plans for today are all used/.test(
      notice,
    )
  );
}

/**
 * Under the "you've used today's AI plans" notice: one tap tells the owner someone wanted more (counted on the
 * admin page, nothing about the person kept), to see whether a paid plan is worth making.
 */
export function MorePlansAsk() {
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'failed'>('idle');

  function ask() {
    setState('sending');
    askForMorePlans().then(
      () => setState('done'),
      () => setState('failed'),
    );
  }

  if (state === 'done') {
    return (
      <View style={styles.box}>
        <Text style={styles.thanks}>Thanks! We’ve noted that you’d like more AI plans.</Text>
      </View>
    );
  }
  return (
    <View style={styles.box}>
      <Text style={styles.text}>Need more than that? Let us know, and we’ll think about a plan with more.</Text>
      <Pressable
        onPress={ask}
        disabled={state === 'sending'}
        accessibilityRole="button"
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          styles.button,
          (pressed || hovered) && styles.buttonHover,
          state === 'sending' && styles.buttonBusy,
        ]}
      >
        <Text style={styles.buttonText}>{state === 'sending' ? 'Sending…' : 'I’d like more AI plans'}</Text>
      </Pressable>
      {state === 'failed' ? <Text style={styles.failed}>Couldn’t send that. Please try again.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: -6, marginBottom: 12, gap: 8 },
  text: { color: '#555', fontSize: 13 },
  thanks: { color: colors.infoText, fontSize: 13, fontWeight: '600' },
  button: {
    alignSelf: 'flex-start',
    borderWidth: 1.5,
    borderColor: colors.button,
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  buttonHover: { backgroundColor: '#FFF1E8' },
  buttonBusy: { opacity: 0.6 },
  buttonText: { color: colors.button, fontWeight: '700', fontSize: 14 },
  failed: { color: '#B42318', fontSize: 13 },
});
