import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';

import { colors } from '../theme';
import type { Day, Money, Stop, TripPlan } from '../types';
import { Appear } from './Look';
import { PlaceField } from './PlaceField';
import { StopPhoto } from './StopPhoto';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** "2026-12-20" → its parts, read as a calendar date (no time zone shifts). */
function dateParts(iso: string) {
  const date = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)));
  return { weekday: date.getUTCDay(), day: date.getUTCDate(), month: date.getUTCMonth() };
}
/** "Sun 20 Dec" */
function shortDate(iso: string) {
  const d = dateParts(iso);
  return `${WEEKDAYS[d.weekday]} ${d.day} ${MONTHS[d.month]}`;
}
/** "Sunday 20 December" */
function longDate(iso: string) {
  const d = dateParts(iso);
  return `${WEEKDAYS_LONG[d.weekday]} ${d.day} ${MONTHS_LONG[d.month]}`;
}

/** A small picture for the day's weather, from its words ("Rain", "Partly cloudy" …). */
function weatherIcon(summary: string) {
  const s = summary.toLowerCase();
  if (/thunder|storm/.test(s)) return '⛈️';
  if (/snow|sleet/.test(s)) return '❄️';
  if (/rain|shower|drizzle/.test(s)) return '🌧️';
  if (/fog|mist|haze/.test(s)) return '🌫️';
  if (/partly|some cloud|few cloud/.test(s)) return '⛅';
  if (/cloud|overcast/.test(s)) return '☁️';
  if (/clear|sun|fair/.test(s)) return '☀️';
  return '🌤️';
}

/**
 * Google Maps directions to a stop from wherever the user is now (Maps fills in "Your location"). Free: it's only a
 * link (no key, no Google charge). Public transport trips get transit directions; taxis and cars get driving ones.
 */
function directionsLink(plan: TripPlan, stop: Stop) {
  const mode = plan.transport === 'TRANSIT' ? 'transit' : 'driving';
  const where = stop.photoPlaceId
    ? `&destination=${encodeURIComponent(`${stop.name}, ${plan.city}`)}&destination_place_id=${encodeURIComponent(stop.photoPlaceId)}`
    : `&destination=${stop.latitude},${stop.longitude}`;
  return `https://www.google.com/maps/dir/?api=1${where}&travelmode=${mode}`;
}

/** Where a touch is: the website's touch events keep it in `changedTouches`, the phone app's on the event itself. */
function touchPoint(e: GestureResponderEvent) {
  const event = e.nativeEvent as unknown as {
    changedTouches?: ArrayLike<{ pageX: number; pageY: number }>;
    pageX: number;
    pageY: number;
  };
  const touch = event.changedTouches?.[0] ?? event;
  return { x: touch.pageX, y: touch.pageY };
}

/**
 * "＋ Add a stop": a place box with hints for the trip's city. The backend checks the place on Google, puts it where
 * it fits the day's route and works out the day's cost again; problems (closed that day, not found …) show here.
 */
function AddStop(props: { plan: TripPlan; day: Day; onAdd: (dayNumber: number, name: string) => Promise<void> }) {
  const { plan, day } = props;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function add(text = name) {
    if (busy || text.trim().length < 2) return;
    setBusy(true);
    setProblem(null);
    try {
      await props.onAdd(day.dayNumber, text.trim());
      setName('');
      setOpen(false);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Could not add this place.');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          styles.addButton,
          (pressed || hovered) && styles.addButtonHover,
        ]}
      >
        <Text style={styles.addButtonText}>＋ Add a stop to day {day.dayNumber}</Text>
      </Pressable>
    );
  }
  return (
    <View style={styles.addBox}>
      <Text style={styles.addTitle}>Add a place to day {day.dayNumber}</Text>
      <PlaceField
        value={name}
        onChange={(text) => {
          setName(text);
          setProblem(null);
        }}
        city={plan.city}
        country={plan.country}
        label={`Place to add to day ${day.dayNumber}`}
        showLabel={false}
        placeholder={`A place in ${plan.city}, e.g. a café, temple or market`}
        onSubmit={() => add()}
        autoFocus
      />
      {problem ? <Text style={styles.addProblem}>{problem}</Text> : null}
      <View style={styles.addRow}>
        <Pressable
          onPress={() => add()}
          disabled={busy || name.trim().length < 2}
          accessibilityRole="button"
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.nextButton,
            (pressed || hovered) && styles.nextButtonActive,
            (busy || name.trim().length < 2) && styles.disabled,
          ]}
        >
          {busy ? (
            <View style={styles.busyRow}>
              <ActivityIndicator color="#fff" size="small" />
              <Text style={styles.nextButtonText}>Checking on Google…</Text>
            </View>
          ) : (
            <Text style={styles.nextButtonText}>Add to day {day.dayNumber}</Text>
          )}
        </Pressable>
        <Pressable
          onPress={() => {
            setOpen(false);
            setProblem(null);
          }}
          accessibilityRole="button"
          hitSlop={8}
        >
          <Text style={styles.navText}>Cancel</Text>
        </Pressable>
      </View>
      <Text style={styles.muted}>
        We check it on Google, fit it into the day’s route and update the day’s cost.
      </Text>
    </View>
  );
}

/**
 * The plan's days as tabs: one day shows at a time (swipe or tap a tab to change), so a long trip isn't one long
 * scroll. On the website the tabs stay at the top of the screen while you scroll through the day.
 * With onAddStop (logged in), each day can get places of the traveller's own and any stop can be removed (undo
 * puts the last removed one back); onLogin asks them to log in first.
 */
export function PlanDays(props: {
  plan: TripPlan;
  money: (m: Money) => string;
  onAddStop?: (dayNumber: number, name: string) => Promise<void>;
  onRemoveStop?: (dayNumber: number, order: number) => Promise<void>;
  onLogin?: () => void;
  /** After a stop was removed: "Removed X" with a button that puts it back, shown on that day. */
  undo?: { dayNumber: number; label: string; onUndo: () => void } | null;
}) {
  const { plan, money } = props;
  const [index, setIndex] = useState(0);
  const boxRef = useRef<ComponentRef<typeof View>>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeProblem, setRemoveProblem] = useState<string | null>(null);
  const day: Day | undefined = plan.days[index];
  if (!day) return null;

  /** Shows another day; from the buttons at the bottom it also scrolls back up to the start of that day. */
  function show(next: number, scrollUp = false) {
    if (next < 0 || next >= plan.days.length) return;
    setIndex(next);
    if (scrollUp && Platform.OS === 'web') {
      const box = boxRef.current as unknown as HTMLElement | null;
      if (box && box.getBoundingClientRect().top < 0) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // Swipe left or right on the day (phones) to change day
  const onTouchStart = (e: GestureResponderEvent) => {
    touchStart.current = touchPoint(e);
  };
  const onTouchEnd = (e: GestureResponderEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const end = touchPoint(e);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) show(dx < 0 ? index + 1 : index - 1);
  };

  const before = plan.days[index - 1];
  const after = plan.days[index + 1];

  return (
    <View ref={boxRef}>
      <View style={styles.tabsBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
          {plan.days.map((d, i) => {
            const selected = i === index;
            return (
              <Pressable
                key={d.dayNumber}
                onPress={() => show(i)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                aria-selected={selected}
                accessibilityLabel={`Day ${d.dayNumber}, ${longDate(d.date)}`}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  styles.tab,
                  (pressed || hovered) && !selected && styles.tabHover,
                  selected && styles.tabSelected,
                ]}
              >
                <Text style={[styles.tabDay, selected && styles.tabTextSelected]}>DAY {d.dayNumber}</Text>
                <Text style={[styles.tabDate, selected && styles.tabTextSelected]}>{shortDate(d.date)}</Text>
                <Text style={[styles.tabWeather, selected && styles.tabTextSelected]}>
                  {weatherIcon(d.weather.summary)} {d.weather.minTempC}–{d.weather.maxTempC}°
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <Appear key={day.dayNumber}>
          <View style={styles.card}>
            <Text style={styles.dayTitle}>
              Day {day.dayNumber} · {longDate(day.date)}
            </Text>
            <Text style={styles.muted}>
              {weatherIcon(day.weather.summary)} {day.weather.summary}, {day.weather.minTempC}–{day.weather.maxTempC}°C
            </Text>

            {props.undo && props.undo.dayNumber === day.dayNumber ? (
              <View style={styles.undo}>
                <Text style={styles.undoText}>{props.undo.label}</Text>
                <Pressable onPress={props.undo.onUndo} accessibilityRole="button" hitSlop={8}>
                  <Text style={styles.undoButton}>Undo</Text>
                </Pressable>
              </View>
            ) : null}
            {day.stops.length === 0 ? (
              <Text style={styles.empty}>
                No places planned for this day{props.onAddStop ? ' yet. Add your own below.' : '.'}
              </Text>
            ) : null}
            {day.stops.map((stop) => (
              <View key={`${stop.order}|${stop.name}`} style={styles.stop}>
                <Text style={styles.time}>{stop.arriveAt.slice(0, 5)}</Text>
                <View style={styles.stopBody}>
                  <View style={styles.nameRow}>
                    {/* Left-aligned even when the name has right-to-left writing in it (e.g. Jawi, Arabic) */}
                    <Text style={styles.stopName}>{stop.name}</Text>
                    {stop.addedByYou ? (
                      <Text style={styles.feeUnknown}>Fee: check</Text>
                    ) : (
                      <Text style={[styles.fee, stop.entryFee.local === 0 && styles.feeFree]}>
                        {stop.entryFee.local === 0 ? 'Free' : money(stop.entryFee)}
                      </Text>
                    )}
                  </View>
                  {stop.addedByYou ? <Text style={styles.mine}>★ Added by you</Text> : null}
                  <Text style={styles.muted}>
                    {/^(open|closed)\b/i.test(stop.openingHours) ? stop.openingHours : `Open ${stop.openingHours}`}
                  </Text>
                  {stop.limits.length > 0 ? <Text style={styles.limit}>⚠︎ {stop.limits.join(' · ')}</Text> : null}
                  <View style={styles.actions}>
                    {stop.photoPlaceId ? (
                      <StopPhoto key={stop.photoPlaceId} placeId={stop.photoPlaceId} name={stop.name} />
                    ) : null}
                    {stop.latitude !== null && stop.longitude !== null ? (
                      <Pressable
                        onPress={() => Linking.openURL(directionsLink(plan, stop))}
                        accessibilityRole="link"
                        accessibilityLabel={`Directions to ${stop.name} in Google Maps`}
                        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                          styles.pill,
                          (pressed || hovered) && styles.pillHover,
                        ]}
                      >
                        <Text style={styles.pillText}>🧭 Directions</Text>
                      </Pressable>
                    ) : null}
                    {stop.latitude !== null ? (
                      <Pressable
                        onPress={() =>
                          Linking.openURL(
                            `https://www.youtube.com/results?search_query=${encodeURIComponent(`${stop.name} ${plan.city}`)}`,
                          )
                        }
                        accessibilityRole="link"
                        accessibilityLabel={`Watch ${stop.name} on YouTube`}
                        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                          styles.pill,
                          (pressed || hovered) && styles.pillHover,
                        ]}
                      >
                        <Text style={styles.pillText}>▶ YouTube</Text>
                      </Pressable>
                    ) : null}
                    {props.onRemoveStop ? (
                      <Pressable
                        disabled={removing !== null}
                        onPress={async () => {
                          const removeStop = props.onRemoveStop;
                          if (!removeStop) return;
                          setRemoving(`${day.dayNumber}|${stop.order}`);
                          setRemoveProblem(null);
                          try {
                            await removeStop(day.dayNumber, stop.order);
                          } catch (e) {
                            setRemoveProblem(e instanceof Error ? e.message : 'Could not remove it.');
                          } finally {
                            setRemoving(null);
                          }
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${stop.name} from day ${day.dayNumber}`}
                        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                          styles.pill,
                          styles.removePill,
                          (pressed || hovered) && styles.removePillHover,
                        ]}
                      >
                        <Text style={styles.removeText}>
                          {removing === `${day.dayNumber}|${stop.order}` ? 'Removing…' : '✕ Remove'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              </View>
            ))}

            {removeProblem ? <Text style={styles.addProblem}>{removeProblem}</Text> : null}
            {props.onAddStop ? (
              <AddStop key={day.dayNumber} plan={plan} day={day} onAdd={props.onAddStop} />
            ) : props.onLogin ? (
              <Pressable onPress={props.onLogin} accessibilityRole="link" style={styles.loginLink}>
                <Text style={styles.navText}>Log in to add your own stops</Text>
              </Pressable>
            ) : null}

            <View style={styles.budget}>
              <Text style={styles.budgetTotal}>
                Day budget{plan.travelers > 1 ? ` for ${plan.travelers}` : ''}: {money(day.budget.total)}
              </Text>
              <Text style={styles.muted}>
                Entry {money(day.budget.entry)} · Food {money(day.budget.food)} · Transport{' '}
                {money(day.budget.transport)}
              </Text>
              {day.budget.transportNote ? (
                <Text style={styles.muted}>Getting around: {day.budget.transportNote}</Text>
              ) : null}
            </View>

            {before || after ? (
              <View style={styles.nav}>
                {before ? (
                  <Pressable onPress={() => show(index - 1, true)} accessibilityRole="button" hitSlop={8}>
                    <Text style={styles.navText}>← Day {before.dayNumber}</Text>
                  </Pressable>
                ) : (
                  <View />
                )}
                {after ? (
                  <Pressable
                    onPress={() => show(index + 1, true)}
                    accessibilityRole="button"
                    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                      styles.nextButton,
                      (pressed || hovered) && styles.nextButtonActive,
                    ]}
                  >
                    <Text style={styles.nextButtonText}>
                      Day {after.dayNumber} · {shortDate(after.date)} →
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        </Appear>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Stays at the top of the screen on the website while scrolling through the day
  tabsBar: {
    ...(Platform.OS === 'web' ? ({ position: 'sticky', top: 0 } as object) : null),
    zIndex: 5,
    backgroundColor: colors.page,
    paddingVertical: 8,
    marginBottom: 4,
  },
  tabs: { flexGrow: 1, gap: 8 },
  tab: {
    flexGrow: 1,
    minWidth: 104,
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F0E6DF',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  tabHover: { backgroundColor: colors.menuHover },
  tabSelected: { backgroundColor: colors.button, borderColor: colors.button },
  tabDay: { fontSize: 12, fontWeight: '800', letterSpacing: 1.5, color: colors.menuSelectedText },
  tabDate: { fontSize: 14, fontWeight: '700', color: '#222', marginTop: 1 },
  tabWeather: { fontSize: 12, color: '#666', marginTop: 2 },
  tabTextSelected: { color: '#fff' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12, gap: 4 },
  dayTitle: { fontSize: 17, fontWeight: '700' },
  muted: { color: '#666', fontSize: 13 },
  stop: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#F2EDE9',
    paddingTop: 10,
    marginTop: 8,
  },
  time: { width: 52, fontSize: 15, fontWeight: '800', color: colors.accent },
  stopBody: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  stopName: { flex: 1, fontSize: 15, fontWeight: '700', color: '#1A1A1A', textAlign: 'left', writingDirection: 'ltr' },
  fee: { fontSize: 13, fontWeight: '700', color: '#444' },
  feeFree: { color: '#1E8E5A' },
  feeUnknown: { fontSize: 12, fontWeight: '700', color: '#8A8A8A' },
  mine: { fontSize: 12, fontWeight: '700', color: colors.accent },
  removePill: { borderColor: '#E8C9C9' },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: '#2B2B2B',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginTop: 8,
  },
  undoText: { flex: 1, color: '#fff', fontSize: 13, fontWeight: '600' },
  undoButton: { color: '#FFB088', fontSize: 14, fontWeight: '800' },
  empty: { color: '#666', fontSize: 14, marginTop: 12, fontStyle: 'italic' },
  removePillHover: { backgroundColor: '#FBECEC' },
  removeText: { color: '#B03A3A', fontSize: 12, fontWeight: '700' },
  addButton: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#F0C9B3',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 12,
  },
  addButtonHover: { backgroundColor: colors.menuHover },
  addButtonText: { color: colors.link, fontWeight: '800', fontSize: 14 },
  addBox: { backgroundColor: colors.page, borderRadius: 12, padding: 12, marginTop: 12, gap: 8 },
  addTitle: { fontSize: 15, fontWeight: '700', color: '#222' },
  addProblem: { color: '#B03A3A', fontSize: 13, fontWeight: '600' },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  busyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  disabled: { opacity: 0.5 },
  loginLink: { marginTop: 12 },
  limit: { color: '#9A5B00', fontSize: 13 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 },
  pill: {
    borderWidth: 1,
    borderColor: '#F3D3C2',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  pillHover: { backgroundColor: colors.menuSelected },
  pillText: { color: colors.link, fontSize: 12, fontWeight: '700' },
  budget: { backgroundColor: colors.infoBackground, borderRadius: 10, padding: 10, marginTop: 12, gap: 2 },
  budgetTotal: { fontWeight: '700', color: colors.infoText },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  navText: { color: colors.link, fontWeight: '700', fontSize: 14 },
  nextButton: { backgroundColor: colors.button, borderRadius: 999, paddingVertical: 9, paddingHorizontal: 16 },
  nextButtonActive: { opacity: 0.85 },
  nextButtonText: { color: colors.buttonText, fontWeight: '700', fontSize: 14 },
});
