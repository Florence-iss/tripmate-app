import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { getAdminSummary } from '../api';
import { colors } from '../theme';
import type { AdminSummary } from '../types';
import { AdminHead, AdminWaiting, adminStyles, count as number, shortDate as dateText, Tile, usd } from './AdminParts';
import { Appear } from './Look';

/** Where the real bills and the full login list are (the page only shows estimates from our own counts). */
const CONSOLES = [
  { label: 'Anthropic billing (Claude)', url: 'https://console.anthropic.com/settings/billing' },
  { label: 'Google Cloud billing', url: 'https://console.cloud.google.com/billing' },
  { label: 'Supabase logins', url: 'https://supabase.com/dashboard/project/_/auth/users' },
];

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

  if (!summary) return <AdminWaiting title="Admin" error={error} />;

  const { users, claude, google } = summary;
  const googleMonth = google.reduce((sum, g) => sum + g.estimatedUsd, 0);
  const updated = new Date(summary.madeAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <Appear>
      <View style={styles.page}>
        <AdminHead
          title="Overview"
          line={`Updated ${updated} · only you can see the admin pages`}
          loading={loading}
          onRefresh={load}
        />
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

const styles = { ...adminStyles, ...StyleSheet.create({
  subTitle: { fontSize: 15, fontWeight: '700', color: '#0B3B5B', marginTop: 10 },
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
}) };
