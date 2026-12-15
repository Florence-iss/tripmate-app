import { useEffect, useRef, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { createPackingList } from '../api';
import { AllowanceLine, readyWhen, useAllowance } from './Allowance';
import { colors } from '../theme';
import { Appear } from './Look';
import type { PackingItem, PackingList, PackingRequest } from '../types';

/** Simple travel tips shown at the bottom of the page (the photo's "Packing tips" button jumps here). */
const PACKING_TIPS = [
  { icon: '🌀', text: 'Roll clothes instead of folding them: they take less space and crease less.' },
  { icon: '🔋', text: 'Power banks and spare batteries go in your hand luggage, never in checked bags (flight rules).' },
  { icon: '🧴', text: 'Liquids in hand luggage: at most airports, bottles of 100 ml or less, in one clear bag.' },
  { icon: '📸', text: 'Keep a photo of your passport and bookings on your phone, and a copy somewhere else.' },
  { icon: '🧥', text: 'Bring one warm layer even to hot places: planes, buses and malls can be cold.' },
  { icon: '🛍️', text: 'Leave a little space in your bag for souvenirs.' },
];

type Ticks = { ticked: string[]; own: string[] };

/** Ticks and the user's own items are kept on this device (the browser's storage), one set per trip. */
function storageKey(trip: PackingRequest) {
  return `tripmate.packing.${[trip.country, trip.city, trip.startDate, trip.endDate]
    .map((s) => s.trim().toLowerCase())
    .join('|')}`;
}

/**
 * The packing list page: pick where and when (the same fields as the planner, passed in as children), then tick
 * things off. Must-pack items come from AI for the city and month; weather items from the real forecast.
 */
export function PackingPage(props: {
  trip: PackingRequest;
  loggedIn: boolean;
  /** Make the list straight away (e.g. opened from a planned trip). */
  startNow: boolean;
  onLogin: () => void;
  /** Where the form and the tips card are, inside this page (so the photo's buttons can scroll to them). */
  onFormY?: (y: number) => void;
  onTipsY?: (y: number) => void;
  children: ReactNode;
}) {
  const [list, setList] = useState<PackingList | null>(null);
  const [listTrip, setListTrip] = useState<PackingRequest | null>(null); // the trip `list` was made for
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticks, setTicks] = useState<Ticks>({ ticked: [], own: [] });
  const [newItem, setNewItem] = useState('');
  const started = useRef(false);
  // New AI packing lists left for this login (asked again after each list; cities already made are free)
  const [allowanceCheck, setAllowanceCheck] = useState(0);
  const allowance = useAllowance(props.loggedIn ? 'login' : null, allowanceCheck);
  const packingLeft = allowance?.packingLists;

  async function makeList() {
    const trip = {
      country: props.trip.country.trim(),
      city: props.trip.city.trim(),
      startDate: props.trip.startDate,
      endDate: props.trip.endDate,
    };
    setLoading(true);
    setError(null);
    try {
      const made = await createPackingList(trip);
      const stored = await AsyncStorage.getItem(storageKey(trip)).catch(() => null);
      setTicks(stored ? (JSON.parse(stored) as Ticks) : { ticked: [], own: [] });
      setList(made);
      setListTrip(trip);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not make the packing list right now.');
    } finally {
      setLoading(false);
      setAllowanceCheck((n) => n + 1);
    }
  }

  useEffect(() => {
    if (props.startNow && !started.current) {
      started.current = true;
      makeList();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.startNow]);

  function update(next: Ticks) {
    setTicks(next);
    if (listTrip) AsyncStorage.setItem(storageKey(listTrip), JSON.stringify(next)).catch(() => {});
  }

  function toggle(id: string) {
    const ticked = ticks.ticked.includes(id) ? ticks.ticked.filter((t) => t !== id) : [...ticks.ticked, id];
    update({ ...ticks, ticked });
  }

  function addOwn() {
    const name = newItem.trim();
    if (!name || ticks.own.some((o) => o.toLowerCase() === name.toLowerCase())) return;
    update({ ...ticks, own: [...ticks.own, name] });
    setNewItem('');
  }

  function removeOwn(name: string) {
    update({ own: ticks.own.filter((o) => o !== name), ticked: ticks.ticked.filter((t) => t !== `own:${name}`) });
  }

  const allIds = list
    ? [
        ...list.mustPack.map((i) => `must:${i.name}`),
        ...list.weather.map((i) => `weather:${i.name}`),
        ...list.essentials.map((i) => `essential:${i.name}`),
        ...ticks.own.map((o) => `own:${o}`),
      ]
    : [];
  const packed = allIds.filter((id) => ticks.ticked.includes(id)).length;

  return (
    <View>
      <Text style={styles.intro} onLayout={(e) => props.onFormY?.(e.nativeEvent.layout.y)}>
        Pick where and when. You&apos;ll get must-packs for the city, items for the weather, and the essentials.
      </Text>

      {props.children}

      <Pressable
        style={({ pressed }) => [styles.button, (pressed || loading) && styles.buttonPressed]}
        onPress={makeList}
        disabled={loading}
        accessibilityRole="button"
      >
        {loading ? (
          <View style={styles.buttonBusy}>
            <ActivityIndicator color={colors.buttonText} />
            <Text style={styles.buttonText}>Packing…</Text>
          </View>
        ) : (
          <Text style={styles.buttonText}>{list ? 'Update my packing list' : 'Make my packing list'}</Text>
        )}
      </Pressable>
      {loading ? (
        <Text style={styles.muted}>A city&apos;s first list is written by AI and can take up to half a minute.</Text>
      ) : (
        <AllowanceLine allowance={packingLeft} one="new AI packing list" many="new AI packing lists" />
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {list ? (
        // A new list gets a new key, so its groups slide in again
        <View style={styles.results} key={listTrip ? storageKey(listTrip) : 'list'}>
          <Text style={styles.tripLine}>
            {list.city}, {list.country} · {list.month} · {list.days} {list.days === 1 ? 'day' : 'days'}
          </Text>
          <View style={styles.progressRow}>
            <Text style={styles.progressText}>
              {packed} of {allIds.length} packed
            </Text>
            {packed > 0 ? (
              <Pressable onPress={() => update({ ...ticks, ticked: [] })} accessibilityRole="button" hitSlop={8}>
                <Text style={styles.link}>Untick all</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={styles.progressTrack}>
            <View
              style={[styles.progressFill, { width: `${allIds.length ? (packed / allIds.length) * 100 : 0}%` }]}
            />
          </View>

          <Section
            order={0}
            title={`✨ Must-pack for ${list.city}`}
            note={
              list.mustPackNote && /AI packing lists/.test(list.mustPackNote) && packingLeft?.availableAt
                ? `${list.mustPackNote} Your next one will be ready ${readyWhen(packingLeft.availableAt)}.`
                : list.mustPackNote
            }
          >
            {list.mustPack.length === 0 && !props.loggedIn ? (
              <Pressable onPress={props.onLogin} accessibilityRole="link">
                <Text style={styles.link}>Log in or create an account</Text>
              </Pressable>
            ) : null}
            <Items items={list.mustPack} prefix="must" ticked={ticks.ticked} onToggle={toggle} />
            {list.mustPack.length > 0 ? <Text style={styles.aiNote}>Suggested by AI: use your own judgement.</Text> : null}
          </Section>

          <Section order={1} title="🌦️ For the weather" note={list.weatherNote}>
            <Items items={list.weather} prefix="weather" ticked={ticks.ticked} onToggle={toggle} />
          </Section>

          <Section order={2} title="🧾 Essentials">
            <Items items={list.essentials} prefix="essential" ticked={ticks.ticked} onToggle={toggle} />
          </Section>

          <Section order={3} title="✏️ Your own items">
            {ticks.own.map((name) => (
              <View key={name} style={styles.ownRow}>
                <View style={styles.flex}>
                  <Check
                    name={name}
                    checked={ticks.ticked.includes(`own:${name}`)}
                    onToggle={() => toggle(`own:${name}`)}
                  />
                </View>
                <Pressable
                  onPress={() => removeOwn(name)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${name}`}
                  hitSlop={8}
                >
                  <Text style={styles.remove}>✕</Text>
                </Pressable>
              </View>
            ))}
            <View style={styles.addRow}>
              <TextInput
                style={[styles.input, styles.flex]}
                value={newItem}
                onChangeText={setNewItem}
                onSubmitEditing={addOwn}
                placeholder="Add an item, e.g. Swimsuit"
                placeholderTextColor="#AAA"
                maxLength={80}
                returnKeyType="done"
              />
              <Pressable
                style={({ pressed }) => [styles.addButton, pressed && styles.buttonPressed]}
                onPress={addOwn}
                accessibilityRole="button"
              >
                <Text style={styles.addButtonText}>Add</Text>
              </Pressable>
            </View>
          </Section>
          <Text style={styles.muted}>Your ticks are saved on this device.</Text>
        </View>
      ) : null}

      <View onLayout={(e) => props.onTipsY?.(e.nativeEvent.layout.y)}>
        <Appear order={6}>
          <View style={styles.tipsCard}>
            <Text style={styles.tipsTitle}>💡 Packing tips</Text>
            {PACKING_TIPS.map((tip) => (
              <View key={tip.text} style={styles.tipRow}>
                <Text style={styles.tipIcon}>{tip.icon}</Text>
                <Text style={styles.tipText}>{tip.text}</Text>
              </View>
            ))}
          </View>
        </Appear>
      </View>
    </View>
  );
}

function Section(props: { title: string; note?: string | null; order: number; children: ReactNode }) {
  return (
    <Appear order={props.order}>
      <View style={styles.card}>
        <Text style={styles.cardTitle} accessibilityRole="header">
          {props.title}
        </Text>
        {props.note ? <Text style={styles.note}>{props.note}</Text> : null}
        {props.children}
      </View>
    </Appear>
  );
}

function Items(props: { items: PackingItem[]; prefix: string; ticked: string[]; onToggle: (id: string) => void }) {
  return (
    <>
      {props.items.map((item) => {
        const id = `${props.prefix}:${item.name}`;
        return (
          <Check
            key={id}
            name={item.name}
            reason={item.reason}
            checked={props.ticked.includes(id)}
            onToggle={() => props.onToggle(id)}
          />
        );
      })}
    </>
  );
}

function Check(props: { name: string; reason?: string; checked: boolean; onToggle: () => void }) {
  return (
    <Pressable
      onPress={props.onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: props.checked }}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.item,
        (pressed || hovered) && styles.itemHover,
      ]}
    >
      <View style={[styles.box, props.checked && styles.boxChecked]}>
        {props.checked ? <Text style={styles.tick}>✓</Text> : null}
      </View>
      <View style={styles.flex}>
        <Text style={[styles.itemName, props.checked && styles.itemDone]}>{props.name}</Text>
        {props.reason ? <Text style={styles.reason}>{props.reason}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tipsCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginTop: 28,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#F2E4D9',
  },
  tipsTitle: { fontSize: 18, fontWeight: '700', color: '#111', marginBottom: 10 },
  tipRow: { flexDirection: 'row', gap: 10, paddingVertical: 6 },
  tipIcon: { fontSize: 18, width: 26 },
  tipText: { flex: 1, fontSize: 15, color: '#333', lineHeight: 21 },
  intro: { color: '#555', fontSize: 14, marginBottom: 12 },
  button: {
    backgroundColor: colors.button,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  buttonPressed: { opacity: 0.7 },
  buttonText: { color: colors.buttonText, fontSize: 17, fontWeight: '700' },
  buttonBusy: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  error: { color: '#B00020', backgroundColor: '#FDECEE', padding: 12, borderRadius: 10, marginBottom: 16 },
  muted: { color: '#666', fontSize: 13, marginBottom: 12, textAlign: 'center' },
  results: { marginTop: 8 },
  tripLine: { fontSize: 17, fontWeight: '700', marginBottom: 6 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  progressText: { color: '#555', fontSize: 14 },
  progressTrack: { height: 8, borderRadius: 4, backgroundColor: '#EDE7E2', marginBottom: 14, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4, backgroundColor: colors.button },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12, gap: 2 },
  cardTitle: { fontSize: 17, fontWeight: '700', marginBottom: 4 },
  note: { color: '#7A4A00', backgroundColor: '#FFF6E5', padding: 10, borderRadius: 8, fontSize: 13, marginBottom: 6 },
  aiNote: { color: '#888', fontSize: 12, marginTop: 6 },
  link: { color: colors.link, fontSize: 14, fontWeight: '600', marginBottom: 4 },
  item: { flexDirection: 'row', gap: 12, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 8 },
  itemHover: { backgroundColor: colors.menuHover },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#B8B0AA',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  boxChecked: { backgroundColor: colors.button, borderColor: colors.button },
  tick: { color: colors.buttonText, fontSize: 14, fontWeight: '800', lineHeight: 16 },
  itemName: { fontSize: 15, fontWeight: '600', color: '#1A1A1A' },
  itemDone: { color: '#999', textDecorationLine: 'line-through' },
  reason: { color: '#666', fontSize: 13, marginTop: 1 },
  flex: { flex: 1 },
  ownRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  remove: { color: '#999', fontSize: 16, paddingHorizontal: 6 },
  addRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D5D9DE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  addButton: {
    borderWidth: 1.5,
    borderColor: colors.button,
    borderRadius: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  addButtonText: { color: colors.button, fontWeight: '700', fontSize: 15 },
});
