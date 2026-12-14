import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { getAdminUsers } from '../api';
import { colors } from '../theme';
import type { AdminUsers } from '../types';
import { AdminHead, AdminWaiting, adminStyles, Chips, count, shortDate, timeAgo, usd } from './AdminParts';
import { Appear } from './Look';

type User = AdminUsers['users'][number];
type Sort = 'active' | 'plans' | 'new';

const SORTS: { value: Sort; label: string }[] = [
  { value: 'active', label: 'Last active' },
  { value: 'plans', label: 'Most AI plans' },
  { value: 'new', label: 'Newest' },
];

const time = (iso: string | null) => (iso ? new Date(iso).getTime() : 0);

const SORTERS: Record<Sort, (a: User, b: User) => number> = {
  active: (a, b) => time(b.lastActive) - time(a.lastActive),
  plans: (a, b) => b.aiPlansTotal - a.aiPlansTotal || time(b.lastActive) - time(a.lastActive),
  new: (a, b) => time(b.joined) - time(a.joined),
};

/** The owner's list of everyone who signed up and what each person used. Read-only. */
export function AdminUsersPage() {
  const [data, setData] = useState<AdminUsers | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>('active');
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await getAdminUsers());
      setNow(Date.now());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let current = true;
    getAdminUsers()
      .then(
        (d) => current && setData(d),
        (e) => current && setError(e instanceof Error ? e.message : 'Could not load the users.'),
      )
      .finally(() => current && setLoading(false));
    return () => {
      current = false;
    };
  }, []);

  const shown = useMemo(() => {
    const text = query.trim().toLowerCase();
    return (data?.users ?? [])
      .filter((u) => !text || (u.email ?? '').toLowerCase().includes(text))
      .sort(SORTERS[sort]);
  }, [data, query, sort]);

  if (!data) return <AdminWaiting title="Users" error={error} />;

  const people = data.users.length;
  const activeWeek = data.users.filter((u) => now - time(u.lastActive) < 7 * 24 * 3600 * 1000).length;

  return (
    <Appear>
      <View style={adminStyles.page}>
        <AdminHead
          title="Users"
          line={`${count(people)} ${people === 1 ? 'person' : 'people'} · ${count(activeWeek)} active in the last 7 days`}
          loading={loading}
          onRefresh={load}
        />
        {error ? <Text style={adminStyles.error}>{error}</Text> : null}
        {data.note ? <Text style={styles.note}>{data.note}</Text> : null}

        <View style={[adminStyles.card, styles.controls]}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by email"
            placeholderTextColor="#999"
            style={styles.search}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Search by email"
          />
          <Chips label="Sort people by" options={SORTS} value={sort} onChange={setSort} />
        </View>

        {shown.length === 0 ? (
          <Text style={styles.empty}>{people === 0 ? 'Nobody has signed up yet.' : 'Nobody matches that email.'}</Text>
        ) : (
          shown.map((u) => <UserRow key={u.id} user={u} limit={data.planLimitPerUser} now={now} />)
        )}

        <Text style={adminStyles.footnote}>
          Costs are estimates: each person’s AI plans and packing lists at the average cost of one. “Last active” is
          their latest AI plan, packing list, saved trip or login.
        </Text>
      </View>
    </Appear>
  );
}

function UserRow(props: { user: User; limit: number; now: number }) {
  const u = props.user;
  const share = props.limit > 0 ? u.aiPlansLast24h / props.limit : 0;
  // Status colours always come with words, never colour alone
  const status = share >= 1 ? 'limit reached' : share >= 0.8 ? 'near the limit' : null;
  return (
    <View style={[adminStyles.card, styles.user]}>
      <View style={styles.userHead}>
        <Text style={styles.email} numberOfLines={1}>
          {u.email ?? 'Email unknown'}
        </Text>
        {u.estimatedUsd !== null ? <Text style={styles.cost}>≈ {usd(u.estimatedUsd)}</Text> : null}
      </View>
      <Text style={styles.when}>
        {u.joined ? `Joined ${shortDate(u.joined)}` : 'Joined: unknown'} · active {timeAgo(u.lastActive, props.now)}
      </Text>
      <View style={styles.stats}>
        <Stat
          label="AI plans, last 24 h"
          value={`${u.aiPlansLast24h} of ${props.limit}`}
          tone={share >= 1 ? 'full' : share >= 0.8 ? 'near' : undefined}
          note={status}
        />
        <Stat label="AI plans this month" value={count(u.aiPlansThisMonth)} />
        <Stat label="AI plans in all" value={count(u.aiPlansTotal)} />
        <Stat label="Packing lists" value={count(u.packingLists)} />
        <Stat label="Saved trips" value={count(u.savedTrips)} />
      </View>
    </View>
  );
}

function Stat(props: { label: string; value: string; tone?: 'near' | 'full'; note?: string | null }) {
  return (
    <View style={[styles.stat, props.tone === 'near' && styles.statNear, props.tone === 'full' && styles.statFull]}>
      <Text style={styles.statValue}>{props.value}</Text>
      <Text style={styles.statLabel}>
        {props.label}
        {props.note ? ` · ${props.note}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 13, color: colors.infoText, backgroundColor: colors.infoBackground, padding: 10, borderRadius: 10 },
  controls: { gap: 12 },
  search: {
    borderWidth: 1,
    borderColor: '#E3D9D2',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    backgroundColor: '#fff',
  },
  empty: { textAlign: 'center', color: '#666', marginVertical: 16 },
  user: { gap: 6 },
  userHead: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  email: { flex: 1, fontSize: 16, fontWeight: '700', color: '#0B3B5B' },
  cost: { fontSize: 14, fontWeight: '700', color: '#222' },
  when: { fontSize: 13, color: '#666' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  stat: { backgroundColor: colors.page, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10, minWidth: 104 },
  statNear: { backgroundColor: '#FFF4D6', borderWidth: 1, borderColor: '#E8A317' },
  statFull: { backgroundColor: '#FDE7E7', borderWidth: 1, borderColor: '#C62828' },
  statValue: { fontSize: 16, fontWeight: '700', color: '#222', fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: 12, color: '#666' },
});
