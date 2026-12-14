import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

/** Shared by the admin pages (Overview, Users, Report): number formats and the page's title row. */

/** "US$0.03", "<US$0.01" for tiny amounts, "US$0" for nothing. */
export function usd(amount: number): string {
  if (amount === 0) return 'US$0';
  if (amount < 0.01) return '<US$0.01';
  return `US$${amount.toFixed(2)}`;
}

export const count = (n: number | null) => (n === null ? '–' : n.toLocaleString('en'));

/** "14 Dec" for a UTC day ("2026-12-14") or a time. */
export function shortDate(iso: string, withWeekday = false): string {
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(withWeekday ? { weekday: 'short' } : {}),
    ...(iso.length === 10 ? { timeZone: 'UTC' } : {}),
  });
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", then the date. */
export function timeAgo(iso: string | null, now = Date.now()): string {
  if (!iso) return 'never';
  const minutes = Math.round((now - new Date(iso).getTime()) / 60000);
  if (minutes < 2) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h ago`;
  if (minutes < 14 * 24 * 60) return `${Math.round(minutes / 1440)} days ago`;
  return shortDate(iso);
}

/** "Users" + a line under it + the Refresh button. */
export function AdminHead(props: { title: string; line: string; loading: boolean; onRefresh: () => void }) {
  return (
    <View style={adminStyles.headRow}>
      <View style={adminStyles.flex}>
        <Text style={adminStyles.title}>{props.title}</Text>
        <Text style={adminStyles.small}>{props.line}</Text>
      </View>
      <Pressable
        onPress={props.onRefresh}
        disabled={props.loading}
        style={({ pressed }) => [adminStyles.refresh, (pressed || props.loading) && adminStyles.pressed]}
        accessibilityRole="button"
      >
        <Text style={adminStyles.refreshText}>{props.loading ? 'Updating…' : '↻ Refresh'}</Text>
      </Pressable>
    </View>
  );
}

/** Before the first answer: a spinner, or why it failed (someone else's login gets a friendly note). */
export function AdminWaiting(props: { title: string; error: string | null }) {
  return (
    <View style={adminStyles.card}>
      <Text style={adminStyles.title}>{props.title}</Text>
      {props.error ? (
        <Text style={adminStyles.error}>
          {props.error.startsWith('Admins only') ? 'This page is only for TripMate’s owner.' : props.error}
        </Text>
      ) : (
        <ActivityIndicator style={adminStyles.loading} color={colors.button} />
      )}
    </View>
  );
}

/** Choices in one row (e.g. 7 / 30 / 90 days, or how to sort). */
export function Chips<T extends string | number>(props: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <View style={adminStyles.chips} accessibilityRole="radiogroup" accessibilityLabel={props.label}>
      {props.options.map((o) => {
        const on = o.value === props.value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => props.onChange(o.value)}
            style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [
              adminStyles.chip,
              hovered && !on && adminStyles.chipHover,
              on && adminStyles.chipOn,
            ]}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
          >
            <Text style={[adminStyles.chipText, on && adminStyles.chipTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const adminStyles = StyleSheet.create({
  page: { gap: 14, marginTop: 8 },
  flex: { flex: 1 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 26, fontWeight: '700', color: '#0B3B5B' },
  small: { fontSize: 12, color: '#777', marginTop: 2 },
  loading: { marginVertical: 24 },
  error: { color: '#B00020', marginTop: 8, fontSize: 15 },
  refresh: {
    borderWidth: 1,
    borderColor: colors.button,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: '#fff',
  },
  refreshText: { color: colors.button, fontWeight: '700' },
  pressed: { opacity: 0.6 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardTitle: { fontSize: 18, fontWeight: '700', color: '#0B3B5B', marginBottom: 4 },
  line: { fontSize: 14, color: '#333', lineHeight: 20 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    flexGrow: 1,
    flexBasis: 140,
    backgroundColor: colors.page,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  tileStrong: { backgroundColor: colors.infoBackground },
  tileValue: { fontSize: 22, fontWeight: '700', color: '#222' },
  tileValueStrong: { color: colors.menuSelectedText },
  tileLabel: { fontSize: 13, color: '#555', marginTop: 2 },
  tileNote: { fontSize: 12, color: '#888' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#E3D9D2',
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  chipHover: { backgroundColor: colors.menuHover },
  chipOn: { backgroundColor: colors.button, borderColor: colors.button },
  chipText: { fontSize: 14, color: '#333' },
  chipTextOn: { color: colors.buttonText, fontWeight: '700' },
  footnote: { fontSize: 12, color: '#777', textAlign: 'center', marginBottom: 8 },
});

/** A number in a soft box, e.g. "Accounts 12". */
export function Tile(props: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <View style={[adminStyles.tile, props.strong && adminStyles.tileStrong]}>
      <Text style={[adminStyles.tileValue, props.strong && adminStyles.tileValueStrong]}>{props.value}</Text>
      <Text style={adminStyles.tileLabel}>{props.label}</Text>
      {props.note ? <Text style={adminStyles.tileNote}>{props.note}</Text> : null}
    </View>
  );
}
