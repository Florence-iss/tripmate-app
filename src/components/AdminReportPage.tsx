import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { getAdminReport } from '../api';
import { colors } from '../theme';
import type { AdminDay, AdminTrends } from '../types';
import { AdminHead, AdminWaiting, adminStyles, Chips, count, shortDate, Tile, usd } from './AdminParts';
import { Appear } from './Look';

const RANGES = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
];

/** One orange (passes the colour checks on white); the bar under the pointer is a darker step of it. */
const BAR = colors.button;
const BAR_ACTIVE = '#9E3308';
const PLOT_HEIGHT = 120;

/** unit: [one, many], e.g. ['AI plan', 'AI plans']. */
type Measure = { title: string; unit: [string, string]; value: (d: AdminDay) => number | null; money?: boolean };

/** Small multiples: one measure per chart, all on their own scale (never two scales in one chart). */
const CHARTS: Measure[] = [
  { title: 'AI plans per day', unit: ['AI plan', 'AI plans'], value: (d) => d.aiPlans },
  { title: 'Sign-ups per day', unit: ['sign-up', 'sign-ups'], value: (d) => d.signups },
  { title: 'Claude spending per day', unit: ['', ''], value: (d) => d.claudeUsd, money: true },
  { title: 'Google calls per day', unit: ['Google call', 'Google calls'], value: (d) => d.googleCalls },
];

const show = (m: Measure, v: number | null) =>
  v === null ? '–' : m.money ? usd(v) : `${count(v)} ${m.unit[v === 1 ? 0 : 1]}`;

/** The owner's day-by-day report: totals, a chart per measure, popular cities and a table of every day. */
export function AdminReportPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AdminTrends | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asked, setAsked] = useState(0); // Refresh asks again
  const [table, setTable] = useState(false);

  useEffect(() => {
    let current = true;
    getAdminReport(days).then(
      (d) => {
        if (!current) return;
        setData(d);
        setError(null);
      },
      (e) => current && setError(e instanceof Error ? e.message : 'Could not load the report.'),
    );
    return () => {
      current = false;
    };
  }, [days, asked]);

  if (!data) return <AdminWaiting title="Report" error={error} />;

  const loading = data.days !== days;
  const t = data.totals;
  return (
    <Appear>
      <View style={adminStyles.page}>
        <AdminHead
          title="Report"
          line={`${shortDate(data.from)} – ${shortDate(data.to)} · days in UTC`}
          loading={loading}
          onRefresh={() => setAsked((n) => n + 1)}
        />
        {error ? <Text style={adminStyles.error}>{error}</Text> : null}
        <Chips label="Time range" options={RANGES} value={days} onChange={setDays} />

        <View style={adminStyles.card}>
          <Text style={adminStyles.cardTitle}>In these {data.days} days</Text>
          <View style={adminStyles.tiles}>
            <Tile label="AI plans" value={count(t.aiPlans)} strong note={`${count(t.failedPlans)} failed`} />
            <Tile label="Sign-ups" value={count(t.signups)} />
            <Tile label="People who used AI" value={count(t.activeUsers)} />
            <Tile label="Claude spending" value={usd(t.claudeUsd)} />
            <Tile label="Google calls" value={count(t.googleCalls)} />
            <Tile label="Trips saved" value={count(t.tripsSaved)} note={`${count(t.samplePlans)} sample plans`} />
          </View>
        </View>

        <View style={styles.grid}>
          {CHARTS.map((m) => (
            <ColumnChart key={m.title} measure={m} daily={data.daily} />
          ))}
        </View>

        <View style={styles.grid}>
          <Places title="Most planned cities (AI)" places={data.plannedPlaces} />
          <Places title="Most saved cities" places={data.savedPlaces} />
        </View>

        <View style={adminStyles.card}>
          <Pressable onPress={() => setTable(!table)} accessibilityRole="button" accessibilityState={{ expanded: table }}>
            <Text style={styles.toggle}>{table ? '▾ Hide the table' : '▸ Show every day as a table'}</Text>
          </Pressable>
          {table ? <DayTable daily={data.daily} /> : null}
        </View>

        <Text style={adminStyles.footnote}>
          {data.countingSince
            ? `Claude spending, Google calls, failed and sample plans and planned cities are counted since ${shortDate(data.countingSince)}.`
            : 'Claude spending, Google calls, failed and sample plans and planned cities are counted from now on.'}
        </Text>
      </View>
    </Appear>
  );
}

/**
 * Columns, one per day, from one baseline. Pointing at (or tapping) a column shows its day and value in the
 * readout line; otherwise the readout shows the period's total.
 */
function ColumnChart(props: { measure: Measure; daily: AdminDay[] }) {
  const m = props.measure;
  const [active, setActive] = useState<number | null>(null);
  const values = props.daily.map((d) => m.value(d));
  const known = values.every((v) => v !== null);
  const max = Math.max(0, ...values.map((v) => v ?? 0));
  const total = values.reduce<number>((sum, v) => sum + (v ?? 0), 0);
  const pick = active === null ? null : props.daily[active];
  const readout = pick
    ? `${shortDate(pick.day!, true)} · ${show(m, m.value(pick))}`
    : known
      ? `Total ${show(m, total)}`
      : 'Needs SUPABASE_SECRET_KEY on the server';

  return (
    <View style={[adminStyles.card, styles.chartCard]}>
      <Text style={styles.chartTitle}>{m.title}</Text>
      <Text style={styles.readout}>{readout}</Text>
      <View style={styles.plotArea}>
        <Text style={styles.axisMax}>{max > 0 ? (m.money ? usd(max) : count(max)) : ''}</Text>
        <View style={styles.plot} onPointerLeave={() => setActive(null)}>
          {props.daily.map((d, i) => {
            const v = values[i] ?? 0;
            const h = max > 0 ? Math.round((v / max) * PLOT_HEIGHT) : 0;
            return (
              <Pressable
                key={d.day}
                onHoverIn={() => setActive(i)}
                onFocus={() => setActive(i)}
                onPress={() => setActive(active === i ? null : i)}
                style={styles.column}
                accessibilityLabel={`${shortDate(d.day!, true)}: ${show(m, values[i])}`}
              >
                {h > 0 ? (
                  <View
                    style={[
                      styles.bar,
                      { height: Math.max(h, 2), backgroundColor: active === i ? BAR_ACTIVE : BAR },
                      h >= 4 && styles.barRounded,
                    ]}
                  />
                ) : null}
              </Pressable>
            );
          })}
        </View>
        <View style={styles.baseline} />
        <View style={styles.xLabels}>
          <Text style={styles.axisText}>{shortDate(props.daily[0].day!)}</Text>
          <Text style={styles.axisText}>{shortDate(props.daily[props.daily.length - 1].day!)}</Text>
        </View>
      </View>
    </View>
  );
}

/** A short ranked list with a thin bar for each city's count (value at the bar's tip). */
function Places(props: { title: string; places: { name: string; count: number }[] }) {
  const max = Math.max(1, ...props.places.map((p) => p.count));
  return (
    <View style={[adminStyles.card, styles.chartCard]}>
      <Text style={styles.chartTitle}>{props.title}</Text>
      {props.places.length === 0 ? <Text style={styles.readout}>None in these days.</Text> : null}
      {props.places.map((p) => (
        <View key={p.name} style={styles.placeRow}>
          <Text style={styles.placeName} numberOfLines={1}>
            {p.name}
          </Text>
          <View style={styles.placeTrack}>
            <View style={[styles.placeBar, { width: `${(p.count / max) * 100}%` }]} />
          </View>
          <Text style={styles.placeCount}>{count(p.count)}</Text>
        </View>
      ))}
    </View>
  );
}

/** Every day's numbers, newest first: the same data as the charts, readable without them. */
function DayTable(props: { daily: AdminDay[] }) {
  const head = ['Day', 'AI plans', 'Failed', 'Sample', 'Packing', 'Sign-ups', 'Claude', 'Google'];
  return (
    <View accessibilityRole="table">
      <View style={[styles.tr, styles.trHead]}>
        {head.map((h, i) => (
          <Text key={h} style={[styles.td, i === 0 && styles.tdDay, styles.th]}>
            {h}
          </Text>
        ))}
      </View>
      {[...props.daily].reverse().map((d) => (
        <View key={d.day} style={styles.tr}>
          <Text style={[styles.td, styles.tdDay]}>{shortDate(d.day!, true)}</Text>
          <Text style={styles.td}>{count(d.aiPlans)}</Text>
          <Text style={styles.td}>{count(d.failedPlans)}</Text>
          <Text style={styles.td}>{count(d.samplePlans)}</Text>
          <Text style={styles.td}>{count(d.packingLists)}</Text>
          <Text style={styles.td}>{count(d.signups)}</Text>
          <Text style={styles.td}>{usd(d.claudeUsd)}</Text>
          <Text style={styles.td}>{count(d.googleCalls)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  chartCard: { flexGrow: 1, flexBasis: 300 },
  chartTitle: { fontSize: 16, fontWeight: '700', color: '#0B3B5B' },
  readout: { fontSize: 14, color: '#222', fontWeight: '600', minHeight: 20 },
  plotArea: { marginTop: 4 },
  axisMax: { fontSize: 11, color: '#888', height: 16 },
  plot: { height: PLOT_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  column: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '100%', maxWidth: 24 },
  barRounded: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  baseline: { height: 1, backgroundColor: '#D9D2CC' },
  xLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  axisText: { fontSize: 11, color: '#888' },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  placeName: { width: 150, fontSize: 14, color: '#222' },
  placeTrack: { flex: 1, height: 10, justifyContent: 'center' },
  placeBar: { height: 10, borderTopRightRadius: 4, borderBottomRightRadius: 4, backgroundColor: BAR },
  placeCount: { width: 36, textAlign: 'right', fontSize: 14, fontWeight: '700', color: '#222' },
  toggle: { color: colors.link, fontSize: 15, fontWeight: '600' },
  tr: { flexDirection: 'row', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F2EDE9' },
  trHead: { borderBottomColor: '#E3D9D2' },
  th: { fontSize: 12, color: '#777', fontWeight: '700' },
  td: { flex: 1, textAlign: 'right', fontSize: 13, color: '#222', fontVariant: ['tabular-nums'] },
  tdDay: { flex: 1.6, textAlign: 'left' },
});
