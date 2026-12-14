import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';

import { deleteTrip, getTrip, listTrips } from '../api';
import { FAMOUS_PLACES, TRIPS_PHOTO, type PhotoCredit } from '../places';
import { colors } from '../theme';
import type { SavedTripSummary, TripPlan } from '../types';
import { cardSizePhoto, citySummary } from '../wikipedia';
import { Credit } from './Hero';
import { Appear } from './Look';

const WIDE = 760; // wider than this: the "Next up" card sits beside the title

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 24 * 60 * 60 * 1000;

/** A trip date ("2026-12-20") as midnight UTC, so day counts don't shift with the time zone. */
const dayOf = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
function today() {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

/** "20 – 22 Dec 2026", "28 Dec – 2 Jan 2027". */
function dateRange(start: string, end: string) {
  const [sy, sm, sd] = [start.slice(0, 4), +start.slice(5, 7) - 1, +start.slice(8, 10)];
  const [ey, em, ed] = [end.slice(0, 4), +end.slice(5, 7) - 1, +end.slice(8, 10)];
  if (start === end) return `${sd} ${MONTHS[sm]} ${sy}`;
  if (sy === ey && sm === em) return `${sd} – ${ed} ${MONTHS[em]} ${ey}`;
  if (sy === ey) return `${sd} ${MONTHS[sm]} – ${ed} ${MONTHS[em]} ${ey}`;
  return `${sd} ${MONTHS[sm]} ${sy} – ${ed} ${MONTHS[em]} ${ey}`;
}

type When = { kind: 'soon' | 'now' | 'done'; label: string; daysAway: number };

/** How far away a trip is: "In 7 days", "Tomorrow", "On now" or "Done". */
function whenOf(trip: SavedTripSummary): When {
  const away = Math.round((dayOf(trip.startDate) - today()) / DAY_MS);
  if (away > 0) return { kind: 'soon', label: away === 1 ? 'Tomorrow' : `In ${away} days`, daysAway: away };
  if (dayOf(trip.endDate) >= today()) return { kind: 'now', label: 'On now', daysAway: 0 };
  return { kind: 'done', label: 'Done ✓', daysAway: away };
}

/** Asks before deleting a trip. Native apps get a system dialog; the browser gets its own confirm box. */
function confirmDelete(trip: SavedTripSummary, onConfirm: () => void) {
  const message = `Delete your ${trip.city} trip (${dateRange(trip.startDate, trip.endDate)})?`;
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(message)) onConfirm();
    return;
  }
  Alert.alert('Delete this trip?', message, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onConfirm },
  ]);
}

/**
 * My trips: a mountain photo with a big title, the user's travel totals and a "Next up" countdown, then every saved
 * trip as a photo card of its city (coming up first, then past trips). Tap a card to open its plan.
 */
export function TripsPage(props: {
  header: ReactNode;
  /** id: the saved trip's, so changes to it (e.g. added stops) are saved to the same trip. */
  onOpen: (plan: TripPlan, id: number) => void;
  onPlanNew: () => void;
}) {
  const { width } = useWindowDimensions();
  const wide = width > WIDE;
  const [fontsLoaded] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold });
  const display = fontsLoaded ? styles.display : null;
  const [trips, setTrips] = useState<SavedTripSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null); // the trip being opened or deleted
  const [gridWidth, setGridWidth] = useState(0);

  const showError = (e: unknown, fallback: string) => setError(e instanceof Error ? e.message : fallback);

  // State is only set once the request settles, and ignored if the page was left before then
  useEffect(() => {
    let cancelled = false;
    listTrips().then(
      (list) => !cancelled && setTrips(list),
      (e) => !cancelled && showError(e, 'Could not load your trips'),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  async function reload() {
    setError(null);
    try {
      setTrips(await listTrips());
    } catch (e) {
      showError(e, 'Could not load your trips');
    }
  }

  async function open(trip: SavedTripSummary) {
    setBusy(trip.id);
    setError(null);
    try {
      props.onOpen((await getTrip(trip.id)).plan, trip.id);
    } catch (e) {
      showError(e, 'Could not open this trip');
      setBusy(null);
    }
  }

  async function remove(trip: SavedTripSummary) {
    setBusy(trip.id);
    setError(null);
    try {
      await deleteTrip(trip.id);
      setTrips((list) => list?.filter((t) => t.id !== trip.id) ?? null);
    } catch (e) {
      showError(e, 'Could not delete this trip');
    } finally {
      setBusy(null);
    }
  }

  // Coming up (soonest first), then past trips (latest first)
  const withWhen = (trips ?? []).map((trip) => ({ trip, when: whenOf(trip) }));
  const upcoming = withWhen
    .filter((t) => t.when.kind !== 'done')
    .sort((a, b) => a.trip.startDate.localeCompare(b.trip.startDate));
  const past = withWhen
    .filter((t) => t.when.kind === 'done')
    .sort((a, b) => b.trip.startDate.localeCompare(a.trip.startDate));
  const next = upcoming[0] ?? null;
  const totalDays = (trips ?? []).reduce((sum, t) => sum + t.days, 0);
  const countries = new Set((trips ?? []).map((t) => t.country.trim().toLowerCase())).size;

  const columns = gridWidth > 900 ? 3 : gridWidth > 560 ? 2 : 1;
  const cardWidth = gridWidth ? (gridWidth - GAP * (columns - 1)) / columns : undefined;

  const grid = (list: typeof withWhen, from: number) => (
    <View style={styles.grid}>
      {list.map(({ trip, when }, i) => (
        <View key={trip.id} style={{ width: cardWidth ?? '100%' }}>
          <Appear order={from + i}>
            <TripCard
              trip={trip}
              when={when}
              busy={busy === trip.id}
              display={display}
              onOpen={() => open(trip)}
              onDelete={() => confirmDelete(trip, () => remove(trip))}
            />
          </Appear>
        </View>
      ))}
    </View>
  );

  return (
    <View>
      <ImageBackground
        source={TRIPS_PHOTO.photo}
        resizeMode="cover"
        style={[styles.hero, wide && styles.heroWide]}
        imageStyle={styles.fill}
      >
        <LinearGradient
          colors={['rgba(20, 16, 30, 0.6)', 'rgba(20, 16, 30, 0.25)', 'rgba(20, 16, 30, 0.7)']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.inner}>
          {props.header}
          <View style={[styles.main, wide && styles.mainWide]}>
            <View style={[styles.left, wide && styles.leftWide]}>
              <Appear>
                <Text style={[styles.title, wide && styles.titleWide, display]} accessibilityRole="header">
                  My trips
                </Text>
                <Text style={[styles.titleSmall, wide && styles.titleSmallWide, display]}>Where to next?</Text>
              </Appear>

              {trips && trips.length > 0 ? (
                <View style={styles.stats}>
                  <Stat icon="🧳" value={trips.length} label={trips.length === 1 ? 'trip' : 'trips'} />
                  <Stat icon="📅" value={totalDays} label={totalDays === 1 ? 'day away' : 'days away'} />
                  <Stat icon="🌏" value={countries} label={countries === 1 ? 'country' : 'countries'} />
                </View>
              ) : null}

              <Pressable
                onPress={props.onPlanNew}
                accessibilityRole="button"
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  styles.outline,
                  (pressed || hovered) && styles.outlineActive,
                ]}
              >
                <Text style={styles.outlineText}>＋ PLAN A NEW TRIP</Text>
              </Pressable>
            </View>

            {next ? (
              <Appear order={2}>
                <Pressable
                  onPress={() => open(next.trip)}
                  accessibilityRole="button"
                  accessibilityLabel={`Next up: ${next.trip.city}, ${next.when.label}. Open the plan`}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.next,
                    wide && styles.nextWide,
                    (pressed || hovered) && styles.nextActive,
                  ]}
                >
                  <Text style={styles.nextLabel}>✈️ NEXT UP</Text>
                  <Text style={[styles.nextCity, display]} numberOfLines={1}>
                    {next.trip.city}
                  </Text>
                  <Text style={styles.nextMeta} numberOfLines={1}>
                    {next.trip.country} · {dateRange(next.trip.startDate, next.trip.endDate)}
                  </Text>
                  <View style={styles.countdown}>
                    {next.when.kind === 'now' ? (
                      <Text style={[styles.countdownBig, display]}>On now 🎉</Text>
                    ) : (
                      <>
                        <Text style={[styles.countdownBig, display]}>{next.when.daysAway}</Text>
                        <Text style={styles.countdownSmall}>{next.when.daysAway === 1 ? 'day to go' : 'days to go'}</Text>
                      </>
                    )}
                  </View>
                </Pressable>
              </Appear>
            ) : null}
          </View>
        </View>
        <Credit credit={TRIPS_PHOTO.credit} style={styles.credit} />
      </ImageBackground>

      <View style={styles.below} onLayout={(e) => setGridWidth(e.nativeEvent.layout.width - 32)}>
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable onPress={reload} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.retry}>Try again</Text>
            </Pressable>
          </View>
        ) : null}

        {trips === null && !error ? <ActivityIndicator style={styles.loading} /> : null}

        {trips?.length === 0 ? (
          <Appear>
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🗺️</Text>
              <Text style={[styles.emptyTitle, display]}>No trips saved yet</Text>
              <Text style={styles.emptyText}>
                Plan a trip, then tap “Save this trip” at the bottom of the plan. It will wait for you here.
              </Text>
              <Pressable
                onPress={props.onPlanNew}
                accessibilityRole="button"
                style={({ pressed }) => [styles.button, pressed && styles.pressed]}
              >
                <Text style={styles.buttonText}>Plan your first trip</Text>
              </Pressable>
            </View>
          </Appear>
        ) : null}

        {upcoming.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>🗓️ Coming up</Text>
            {grid(upcoming, 0)}
          </>
        ) : null}

        {past.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>📸 Past trips</Text>
            {grid(past, upcoming.length)}
          </>
        ) : null}
      </View>
    </View>
  );
}

function Stat(props: { icon: string; value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statIcon}>{props.icon}</Text>
      <Text style={styles.statValue}>{props.value}</Text>
      <Text style={styles.statLabel}>{props.label}</Text>
    </View>
  );
}

/** The photo for a trip card: one of our famous-place photos if it's that city, else the city's Wikipedia photo. */
function useCityPhoto(city: string, country: string) {
  const famous = FAMOUS_PLACES.find((p) => p.city.toLowerCase() === city.trim().toLowerCase());
  const [found, setFound] = useState<{ source: ImageSourcePropType; credit: PhotoCredit } | null>(null);
  useEffect(() => {
    if (famous) return;
    let current = true;
    citySummary(city.trim(), country.trim()).then((summary) => {
      if (current && summary?.photo) {
        setFound({ source: { uri: cardSizePhoto(summary.photo.uri) }, credit: summary.photo.credit });
      }
    });
    return () => {
      current = false;
    };
  }, [famous, city, country]);
  return famous ? { source: famous.photo, credit: famous.credit } : found;
}

function TripCard(props: {
  trip: SavedTripSummary;
  when: When;
  busy: boolean;
  display: object | null;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const { trip, when } = props;
  const photo = useCityPhoto(trip.city, trip.country);
  const done = when.kind === 'done';

  const top = (
    <>
      <LinearGradient
        colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.65)']}
        locations={[0, 0.4, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.chips}>
        <Text style={[styles.chip, when.kind === 'soon' && styles.chipSoon, when.kind === 'now' && styles.chipNow]}>
          {when.label}
        </Text>
        <Text style={[styles.chip, styles.chipDays]}>
          {trip.days} {trip.days === 1 ? 'day' : 'days'}
        </Text>
      </View>
      <View style={styles.cardNames}>
        <Text style={[styles.cardCity, props.display]} numberOfLines={1}>
          {trip.city}
        </Text>
        <Text style={styles.cardCountry} numberOfLines={1}>
          {trip.country}
        </Text>
      </View>
    </>
  );

  return (
    <Pressable
      onPress={props.onOpen}
      disabled={props.busy}
      accessibilityRole="button"
      accessibilityLabel={`Open your ${trip.city} trip`}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.card,
        (pressed || hovered) && styles.cardActive,
        done && styles.cardDone,
      ]}
    >
      {photo ? (
        <ImageBackground source={photo.source} resizeMode="cover" style={styles.photo} imageStyle={styles.fill}>
          {top}
          <Credit credit={photo.credit} style={styles.cardCredit} />
        </ImageBackground>
      ) : (
        // No photo (yet): a warm sunset colour with the city's first letter
        <LinearGradient colors={['#F08A4B', '#B23A0B']} style={styles.photo}>
          <Text style={[styles.initial, props.display]}>{trip.city.trim().charAt(0).toUpperCase()}</Text>
          {top}
        </LinearGradient>
      )}

      <View style={styles.cardBottom}>
        <Text style={styles.cardDates}>📅 {dateRange(trip.startDate, trip.endDate)}</Text>
        <View style={styles.cardActions}>
          {props.busy ? (
            <ActivityIndicator size="small" color={colors.button} />
          ) : (
            <>
              <Text style={styles.openText}>Open plan →</Text>
              <Pressable
                onPress={props.onDelete}
                accessibilityRole="button"
                accessibilityLabel={`Delete ${trip.city} trip`}
                hitSlop={8}
                style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                  styles.delete,
                  (pressed || hovered) && styles.deleteActive,
                ]}
              >
                <Text style={styles.deleteText}>Delete</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const GAP = 16;

const shadow = {
  textShadowColor: 'rgba(0,0,0,0.45)',
  textShadowRadius: 10,
} as const;

const styles = StyleSheet.create({
  // A photo that fills its box (the website otherwise sizes it at the file's own pixel size)
  fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  hero: { paddingBottom: 34 },
  heroWide: { minHeight: 470, paddingBottom: 48 },
  inner: { width: '100%', maxWidth: 1080, alignSelf: 'center', padding: 16 },
  main: { marginTop: 18, gap: 24 },
  mainWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 34 },
  left: { gap: 18 },
  leftWide: { flexShrink: 1, maxWidth: 560 },
  display: { fontFamily: 'Fredoka_700Bold', fontWeight: 'normal' },
  title: { color: '#fff', fontSize: 46, fontWeight: '800', lineHeight: 52, ...shadow },
  titleWide: { fontSize: 72, lineHeight: 80 },
  titleSmall: { color: '#fff', fontSize: 27, fontWeight: '700', lineHeight: 32, ...shadow },
  titleSmallWide: { fontSize: 40, lineHeight: 46 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderColor: 'rgba(255,255,255,0.4)',
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  statIcon: { fontSize: 15 },
  statValue: { color: '#fff', fontSize: 18, fontWeight: '800' },
  statLabel: { color: 'rgba(255,255,255,0.9)', fontSize: 14 },
  outline: {
    alignSelf: 'flex-start',
    borderWidth: 2,
    borderColor: '#fff',
    borderRadius: 999,
    paddingVertical: 13,
    paddingHorizontal: 32,
  },
  outlineActive: { backgroundColor: 'rgba(255,255,255,0.18)' },
  outlineText: { color: '#fff', fontWeight: '700', letterSpacing: 2.5, fontSize: 15 },
  // The "Next up" card: frosted glass with a big orange countdown
  next: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderColor: 'rgba(255,255,255,0.45)',
    borderWidth: 1,
    borderRadius: 22,
    padding: 20,
    gap: 2,
  },
  nextWide: { width: 320 },
  nextActive: { backgroundColor: 'rgba(255,255,255,0.22)' },
  nextLabel: { color: '#FFD4BA', fontSize: 13, fontWeight: '800', letterSpacing: 2 },
  nextCity: { color: '#fff', fontSize: 34, fontWeight: '800', marginTop: 4, ...shadow },
  nextMeta: { color: 'rgba(255,255,255,0.9)', fontSize: 14 },
  countdown: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    alignSelf: 'flex-start',
    backgroundColor: colors.button,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 16,
    marginTop: 14,
  },
  countdownBig: { color: '#fff', fontSize: 34, fontWeight: '800' },
  countdownSmall: { color: '#fff', fontSize: 15, fontWeight: '700' },
  credit: { position: 'absolute', right: 10, bottom: 6 },
  below: { width: '100%', maxWidth: 1080, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 24, paddingBottom: 48 },
  loading: { marginTop: 24 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: '#FDECEE',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorText: { color: '#B00020', flex: 1 },
  retry: { color: colors.link, fontWeight: '700' },
  empty: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 28,
    gap: 8,
    borderWidth: 1,
    borderColor: '#F0E6DF',
  },
  emptyIcon: { fontSize: 46 },
  emptyTitle: { fontSize: 24, fontWeight: '800', color: '#1A1A1A' },
  emptyText: { color: '#555', fontSize: 15, textAlign: 'center', maxWidth: 420, lineHeight: 22 },
  button: { backgroundColor: colors.button, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 28, marginTop: 8 },
  buttonText: { color: colors.buttonText, fontWeight: '700', fontSize: 16 },
  pressed: { opacity: 0.8 },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: '#1A1A1A', marginBottom: 12, marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, marginBottom: 24 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F0E6DF',
    shadowColor: '#5A2A10',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  cardActive: { transform: [{ translateY: -3 }], shadowOpacity: 0.2 },
  cardDone: { opacity: 0.9 },
  photo: { height: 180, justifyContent: 'flex-end' },
  initial: {
    position: 'absolute',
    right: 18,
    top: 30,
    fontSize: 110,
    lineHeight: 120,
    color: 'rgba(255,255,255,0.25)',
    fontWeight: '800',
  },
  chips: { position: 'absolute', top: 10, left: 10, right: 10, flexDirection: 'row', justifyContent: 'space-between' },
  chip: {
    overflow: 'hidden',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
    fontSize: 12,
    fontWeight: '800',
    color: '#fff',
    backgroundColor: 'rgba(30,30,30,0.55)',
  },
  chipSoon: { backgroundColor: colors.button },
  chipNow: { backgroundColor: '#1E8E5A' },
  chipDays: { backgroundColor: 'rgba(255,255,255,0.9)', color: '#1A1A1A' },
  cardNames: { padding: 14, paddingBottom: 20 },
  cardCity: { color: '#fff', fontSize: 28, fontWeight: '800', ...shadow },
  cardCountry: { color: 'rgba(255,255,255,0.92)', fontSize: 14, fontWeight: '600', ...shadow },
  cardCredit: { position: 'absolute', right: 8, bottom: 4, fontSize: 9 },
  cardBottom: { padding: 14, gap: 10 },
  cardDates: { color: '#333', fontSize: 14, fontWeight: '600' },
  cardActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 30 },
  openText: { color: colors.link, fontWeight: '800', fontSize: 15 },
  delete: { borderRadius: 999, paddingVertical: 5, paddingHorizontal: 12, borderWidth: 1, borderColor: '#F3C7CD' },
  deleteActive: { backgroundColor: '#FDECEE' },
  deleteText: { color: '#B00020', fontWeight: '700', fontSize: 13 },
});
