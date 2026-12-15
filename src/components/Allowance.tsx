import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { getAiAllowance } from '../api';
import type { AiAllowance, Allowance } from '../types';

/** "at 9:42 PM", "tomorrow at 9:42 AM" or "on Wed at 9:42 AM", in the traveller's own time. */
export function readyWhen(iso: string, now = new Date()) {
  const at = new Date(iso);
  const time = at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(at) - day(now)) / 86_400_000);
  if (days <= 0) return `at ${time}`;
  if (days === 1) return `tomorrow at ${time}`;
  return `on ${at.toLocaleDateString([], { weekday: 'short' })} at ${time}`;
}

/**
 * The login's AI allowance, asked for again whenever `refresh` changes (e.g. after each plan); null when logged
 * out or if the server can't say.
 */
export function useAllowance(userId: string | null, refresh: number): AiAllowance | null {
  const [found, setFound] = useState<{ key: string; allowance: AiAllowance | null } | null>(null);
  const key = `${userId}|${refresh}`;
  useEffect(() => {
    if (!userId) return;
    let current = true;
    getAiAllowance().then(
      (allowance) => current && setFound({ key, allowance }),
      () => current && setFound({ key, allowance: null }),
    );
    return () => {
      current = false;
    };
  }, [userId, key]);
  // Until the new answer comes, keep showing the last one for this login
  return userId && found && found.key.startsWith(`${userId}|`) ? found.allowance : null;
}

/** "3 of 5 AI plans left", or, when none are, when the next one is ready. */
export function allowanceText(a: Allowance, one: string, many: string) {
  if (a.left > 0) return `${a.left} of ${a.limit} ${a.limit === 1 ? one : many} left`;
  const when = a.availableAt ? readyWhen(a.availableAt) : 'later';
  return a.appFull
    ? `TripMate's ${many} are used up for now. The next one is ready ${when}.`
    : `No ${many} left. Your next one is ready ${when}.`;
}

/** A small line under the button that starts AI work. */
export function AllowanceLine(props: { allowance: Allowance | undefined; one: string; many: string }) {
  if (!props.allowance) return null;
  const used = props.allowance.left === 0;
  return (
    <Text style={[styles.line, used && styles.used]}>
      {used ? '⏳ ' : ''}
      {allowanceText(props.allowance, props.one, props.many)}
    </Text>
  );
}

const styles = StyleSheet.create({
  line: { color: '#666', fontSize: 13, textAlign: 'center', marginTop: 8, marginBottom: 8 },
  used: { color: '#9A5B00', fontWeight: '600' },
});
