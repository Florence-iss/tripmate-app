import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { getAdminSummary } from '../api';
import { colors } from '../theme';
import type { AdminSummary } from '../types';
import { Appear } from './Look';

/** Where the real bills and the full login list are (the page only shows estimates from our own counts). */
const CONSOLES = [
  { label: 'Anthropic billing (Claude)', url: 'https://console.anthropic.com/settings/billing' },
  { label: 'Google Cloud billing', url: 'https://console.cloud.google.com/billing' },
  { label: 'Supabase logins', url: 'https://supabase.com/dashboard/project/_/auth/users' },
];

/** "US$0.03", "<US$0.01" for tiny amounts, "US$0" for nothing. */
function usd(amount: number): string {
  if (amount === 0) return 'US$0';
  if (amount < 0.01) return '<US$0.01';
  return `US$${amount.toFixed(2)}`;
}

const number = (n: number | null) => (n === null ? '–' : n.toLocaleString('en'));

function dateText(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/**
 * The owner's admin page: how many people use TripMate, what they do, what it costs and how close today is to
 * each daily cap. Read-only. Only logins in the backend's ADMIN_EMAILS get the numbers; anyone else sees a note.
 */
export function AdminPage() {
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSummary(await getAdminSummary());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the admin page.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let current = true;
    getAdminSummary().then(
      (s) => current && setSummary(s),
      (e) => current && setError(e instanceof Error ? e.message : 'Could not load the admin page.'),
    ).finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, []);

  if (!summary) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Admin</Text>
        {loading ? <ActivityIndicator style={styles.loading} color={colors.button} /> : null}
        {error ? (
          <Text style={styles.error}>
            {error.startsWith('Admins only') ? 'This page is only for TripMate’s owner.' : error}
          </Text>
        ) : null}
      </View>
    );
  }

  const { users, claude, google } = summary;
  const googleMonth = google.reduce((sum, g) => sum + g.estimatedUsd, 0);
  const updated = new Date(summary.madeAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <Appear>
      <View style={styles.page}>
        <View style={styles.headRow}>
          <View style={styles.flex}>
            <Text style={styles.title}>Admin</Text>
            <Text style={styles.small}>Updated {updated} · only you can see this page</Text>
          </View>
          <Pressable
            onPress={load}
            disabled={loading}
            style={({ pressed }) => [styles.refresh, (pressed || loading) && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.refreshText}>{loading ? 'Updating…' : '↻ Refresh'}</Text>
          </Pressable>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {/* Spending first: the thing to keep an eye on */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>💸 Spending this month (estimated)</Text>
          <View style={styles.tiles}>
            <Tile label="Total" value={usd(claude.thisMonth.usd + googleMonth)} strong />
            <Tile label="Claude" value={usd(claude.thisMonth.usd)} note={`${claude.thisMonth.calls} calls`} />
            <Tile label="Google" value={usd(googleMonth)} note="beyond the free calls" />
          </View>
          <Text style={styles.line}>
            Claude today {usd(claude.today.usd)} ({claude.today.calls} calls) · last 7 days {usd(claude.last7Days.usd)} (
            {claude.last7Days.calls} calls)
          </Text>
          <Text style={styles.line}>
            {claude.averagePlanUsd === null
              ? 'No AI plans this month yet.'
              : `An AI plan costs about ${usd(claude.averagePlanUsd)} on average.`}
            {claude.model ? ` Model: ${claude.model}.` : ''}
          </Text>

          <Text style={styles.subTitle}>Google this month, against its free calls</Text>
          {google.map((g) => (
            <View key={g.googleName} style={styles.meterBlock}>
              <View style={styles.meterHead}>
                <Text style={styles.meterLabel}>{g.label}</Text>
                <Text style={styles.meterValue}>
                  {number(g.thisMonth)} of {number(g.freePerMonth)} free
                  {g.estimatedUsd > 0 ? ` · ${usd(g.estimatedUsd)}` : ''}
                </Text>
              </View>
              <Meter used={g.thisMonth} limit={g.freePerMonth} />
              <Text style={styles.small}>
                {g.parts ? `${g.parts} · ` : ''}today {number(g.today)} · then US${g.usdPer1000.toFixed(2)} per 1,000 (
                {g.googleName})
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>🚦 Limits right now</Text>
          {summary.limits.map((l) => (
            <View key={l.label} style={styles.meterBlock}>
              <View style={styles.meterHead}>
                <Text style={styles.meterLabel}>{l.label}</Text>
                <Text style={styles.meterValue}>
                  {number(l.used)} of {number(l.limit)}
                </Text>
              </View>
              <Meter used={l.used} limit={l.limit} />
              <Text style={styles.small}>{l.period}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>👥 People</Text>
          <View style={styles.tiles}>
            <Tile label="Accounts" value={number(users.total)} strong />
            <Tile label="New, last 7 days" value={number(users.newLast7Days)} />
            <Tile label="New this month" value={number(users.newThisMonth)} />
            <Tile label="Logged in, last 7 days" value={number(users.signedInLast7Days)} />
            <Tile label="Made an AI plan, last 7 days" value={number(users.madeAiPlanLast7Days)} />
            <Tile label="Have saved trips" value={number(users.withSavedTrips)} />
          </View>
          {users.note ? <Text style={styles.small}>{users.note}</Text> : null}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>📈 What people did</Text>
          <View style={[styles.row, styles.rowHead]}>
            <Text style={[styles.cell, styles.cellLabel, styles.headText]} />
            <Text style={[styles.cell, styles.headText]}>Today</Text>
            <Text style={[styles.cell, styles.headText]}>7 days</Text>
            <Text style={[styles.cell, styles.headText]}>Month</Text>
          </View>
          {summary.activity.map((a) => (
            <View key={a.label} style={styles.row}>
              <Text style={[styles.cell, styles.cellLabel]}>{a.label}</Text>
              <Text style={styles.cell}>{number(a.today)}</Text>
              <Text style={styles.cell}>{number(a.last7Days)}</Text>
              <Text style={styles.cell}>{number(a.thisMonth)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>🧾 Real bills</Text>
          <Text style={styles.line}>
            Money here is worked out from TripMate’s own counts. The real amounts are on these pages:
          </Text>
          {CONSOLES.map((c) => (
            <Pressable key={c.url} onPress={() => Linking.openURL(c.url)} accessibilityRole="link">
              <Text style={styles.link}>{c.label} ↗</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.footnote}>
          Days and months are in UTC (Singapore time minus 8 hours).
          {summary.countingSince
            ? ` Google calls, Claude costs, failed plans and added places are counted since ${dateText(summary.countingSince)}.`
            : ' Google calls, Claude costs, failed plans and added places are counted from now on.'}
        </Text>
      </View>
    </Appear>
  );
}

function Tile(props: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <View style={[styles.tile, props.strong && styles.tileStrong]}>
      <Text style={[styles.tileValue, props.strong && styles.tileValueStrong]}>{props.value}</Text>
      <Text style={styles.tileLabel}>{props.label}</Text>
      {props.note ? <Text style={styles.tileNote}>{props.note}</Text> : null}
    </View>
  );
}

/** A bar showing how much of a limit is used: orange, amber from 80 %, red when full. */
function Meter(props: { used: number; limit: number }) {
  const share = props.limit > 0 ? Math.min(1, props.used / props.limit) : 1;
  const color = share >= 1 ? '#C62828' : share >= 0.8 ? '#E8A317' : colors.button;
  return (
    <View style={styles.meter} accessibilityRole="progressbar" aria-valuenow={Math.round(share * 100)}>
      <View style={[styles.meterFill, { width: `${Math.max(share * 100, props.used > 0 ? 2 : 0)}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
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
  subTitle: { fontSize: 15, fontWeight: '700', color: '#0B3B5B', marginTop: 10 },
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
  meterBlock: { marginTop: 6 },
  meterHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginBottom: 4 },
  meterLabel: { fontSize: 14, color: '#222', flexShrink: 1 },
  meterValue: { fontSize: 14, color: '#222', fontWeight: '700', flexShrink: 0 },
  meter: { height: 8, borderRadius: 4, backgroundColor: '#F0E8E2', overflow: 'hidden' },
  meterFill: { height: 8, borderRadius: 4 },
  row: { flexDirection: 'row', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: '#F2EDE9' },
  rowHead: { paddingTop: 0 },
  headText: { fontSize: 12, color: '#777', fontWeight: '700' },
  cell: { width: 64, textAlign: 'right', fontSize: 14, color: '#222', fontVariant: ['tabular-nums'] },
  cellLabel: { flex: 1, width: 'auto', textAlign: 'left' },
  link: { color: colors.link, fontSize: 15, fontWeight: '600', paddingVertical: 4 },
  footnote: { fontSize: 12, color: '#777', textAlign: 'center', marginBottom: 8 },
});
