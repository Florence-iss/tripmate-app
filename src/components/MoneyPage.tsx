import { useEffect, useMemo, useState, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  ImageBackground,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';

import { getRates } from '../api';
import { MONEY_PHOTO } from '../places';
import { colors } from '../theme';
import type { CurrencyRate, MoneyRates } from '../types';
import { Credit } from './Hero';
import { Appear } from './Look';

const WIDE = 860; // wider than this: title on the left, converter on the right

const LAST_CURRENCY_KEY = 'tripmate.money.currency';

/** Currencies Singapore travellers use most, shown as quick picks. */
const POPULAR = ['MYR', 'THB', 'JPY', 'IDR', 'KRW', 'VND', 'CNY', 'TWD', 'HKD', 'AUD', 'USD', 'EUR', 'GBP'];

/** S$ amounts for the cheat sheet; each becomes a round local amount near it. */
const CHEAT_SHEET_SGD = [1, 5, 10, 20, 50, 100];

/** Turns typed text like "1,500" or "12.5" into a number; null if it isn't one. */
function parseAmount(text: string): number | null {
  const cleaned = text.replace(/[,\s]/g, '');
  if (cleaned === '' || !/^\d*\.?\d*$/.test(cleaned) || cleaned === '.') return null;
  return Number(cleaned);
}

function format(amount: number, decimals: number) {
  return amount.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: decimals });
}

/** Singapore dollars always show cents, e.g. 0.80. */
const sgd = (amount: number) => amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Big-number currencies (yen, rupiah, dong …) don't use cents in daily life. */
const localDecimals = (c: CurrencyRate) => (c.perSgd >= 50 ? 0 : 2);

/** A round number near x: 1, 2 or 5 × a power of ten (e.g. 1,244 → 1,000; 3,700 → 5,000). */
function roundNear(x: number) {
  const power = 10 ** Math.floor(Math.log10(x));
  const best = [1, 2, 5, 10].reduce((a, b) => (Math.abs(b * power - x) < Math.abs(a * power - x) ? b : a));
  return best * power;
}

/** The flag for a currency, from the country letters its code starts with (JPY → 🇯🇵, EUR → 🇪🇺). */
function flag(code: string) {
  if (!/^[A-WYZ][A-Z]/.test(code)) return '💱'; // X… codes are shared or special currencies, with no one flag
  return String.fromCodePoint(...[...code.slice(0, 2)].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}

/** A handy rough number for doing the maths in your head (2 significant figures, e.g. 124.44 → 120). */
const roughly = (x: number) => Number(x.toPrecision(2)).toLocaleString('en-US');

function matches(c: CurrencyRate, search: string) {
  const s = search.trim().toLowerCase();
  return (
    c.code.toLowerCase().includes(s) ||
    c.name.toLowerCase().includes(s) ||
    c.countries.some((country) => country.toLowerCase().includes(s))
  );
}

/**
 * The money converter: pick a country or currency, type an amount on either side and see the other straight
 * away. Rates come once from the backend (free, updated daily); all the maths happens here.
 */
export function MoneyPage(props: {
  /** The currency to start with, e.g. the planned trip's. */
  currency: string | null;
  /** The TripMate title, menu and tabs, drawn on the photo. */
  header: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const wide = width > WIDE;
  const [fontsLoaded] = useFonts({ Fredoka_700Bold });
  const [rates, setRates] = useState<MoneyRates | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [localText, setLocalText] = useState('');
  const [sgdText, setSgdText] = useState('');
  const [typedIn, setTypedIn] = useState<'local' | 'sgd'>('local');

  /** "Try again" after a failure. */
  function retry() {
    setLoading(true);
    setError(null);
    fetchRates();
  }

  async function fetchRates() {
    try {
      const today = await getRates();
      const saved = await AsyncStorage.getItem(LAST_CURRENCY_KEY).catch(() => null);
      const known = (c: string | null) => (c && today.currencies.some((r) => r.code === c) ? c : null);
      const start = known(props.currency) ?? known(saved) ?? 'JPY';
      setRates(today);
      choose(start, today, true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Exchange rates aren’t available right now.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchRates();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const byCode = useMemo(() => new Map((rates?.currencies ?? []).map((c) => [c.code, c])), [rates]);
  const current = code ? byCode.get(code) ?? null : null;

  /** Picks a currency. The first time it starts with a round amount worth about S$10. */
  function choose(next: string, all: MoneyRates | null = rates, starting = false) {
    const c = all?.currencies.find((r) => r.code === next);
    if (!c) return;
    setCode(next);
    setSearch('');
    AsyncStorage.setItem(LAST_CURRENCY_KEY, next).catch(() => {});
    if (starting) {
      const local = roundNear(c.perSgd * 10);
      setTypedIn('local');
      setLocalText(format(local, localDecimals(c)));
      setSgdText(format(local / c.perSgd, 2));
    } else if (typedIn === 'local') {
      const n = parseAmount(localText);
      setSgdText(n === null ? '' : format(n / c.perSgd, 2));
    } else {
      const n = parseAmount(sgdText);
      setLocalText(n === null ? '' : format(n * c.perSgd, localDecimals(c)));
    }
  }

  function typeLocal(text: string) {
    setTypedIn('local');
    setLocalText(text);
    const n = parseAmount(text);
    setSgdText(n === null || !current ? '' : format(n / current.perSgd, 2));
  }

  function typeSgd(text: string) {
    setTypedIn('sgd');
    setSgdText(text);
    const n = parseAmount(text);
    setLocalText(n === null || !current ? '' : format(n * current.perSgd, localDecimals(current)));
  }

  const results = search.trim()
    ? (rates?.currencies ?? []).filter((c) => c.code !== 'SGD' && matches(c, search)).slice(0, 6)
    : [];
  const quickPicks = [
    ...(props.currency && props.currency !== 'SGD' ? [props.currency] : []),
    ...POPULAR.filter((c) => c !== props.currency),
  ].filter((c) => byCode.has(c));

  const cheatSheet = current
    ? [...new Set(CHEAT_SHEET_SGD.map((sgd) => roundNear(current.perSgd * sgd)))]
    : [];
  const updated = rates
    ? new Date(rates.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

  const converter = (
    <View style={styles.card}>
      {loading ? <ActivityIndicator style={styles.loading} color={colors.button} /> : null}

      {error ? (
        <View>
          <Text style={styles.error}>{error}</Text>
          <Pressable style={({ pressed }) => [styles.button, pressed && styles.pressed]} onPress={retry}>
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}

      {rates && current ? (
        <>
          <Text style={styles.label}>Country or currency</Text>
          <TextInput
            style={styles.input}
            value={search}
            onChangeText={setSearch}
            placeholder={`${current.name} · type to change, e.g. Japan or baht`}
            placeholderTextColor="#888"
            autoCorrect={false}
            accessibilityLabel="Search country or currency"
          />
          {results.length > 0 ? (
            <View style={styles.results}>
              {results.map((c) => (
                <Pressable
                  key={c.code}
                  onPress={() => choose(c.code)}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.result,
                    (pressed || hovered) && styles.resultHover,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.resultName}>
                    {flag(c.code)} {c.name} ({c.code})
                  </Text>
                  {c.countries.length > 0 ? (
                    <Text style={styles.resultCountries} numberOfLines={1}>
                      {c.countries.join(', ')}
                    </Text>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ) : search.trim() ? (
            <Text style={styles.muted}>No country or currency matches “{search.trim()}”.</Text>
          ) : null}

          <View style={styles.amountRow}>
            <View style={styles.unitBadge}>
              <Text style={styles.unitText}>
                {flag(current.code)} {current.code}
              </Text>
            </View>
            <TextInput
              style={styles.amount}
              value={localText}
              onChangeText={typeLocal}
              keyboardType="decimal-pad"
              inputMode="decimal"
              accessibilityLabel={`Amount in ${current.name}`}
            />
          </View>
          <View style={styles.equalsRow}>
            <View style={styles.equalsLine} />
            <View style={styles.equalsCircle}>
              <Text style={styles.equalsText}>=</Text>
            </View>
            <View style={styles.equalsLine} />
          </View>
          <View style={styles.amountRow}>
            <View style={styles.unitBadge}>
              <Text style={styles.unitText}>🇸🇬 S$</Text>
            </View>
            <TextInput
              style={styles.amount}
              value={sgdText}
              onChangeText={typeSgd}
              keyboardType="decimal-pad"
              inputMode="decimal"
              accessibilityLabel="Amount in Singapore dollars"
            />
          </View>
          <Text style={styles.rateLine}>
            S$1 = {format(current.perSgd, current.perSgd >= 50 ? 2 : 4)} {current.code} · 1 {current.code} = S$
            {format(1 / current.perSgd, 1 / current.perSgd < 0.01 ? 6 : 4)}
          </Text>
        </>
      ) : null}
    </View>
  );

  const tips = current
    ? [
        {
          icon: '🧮',
          text:
            current.perSgd >= 2
              ? `Quick maths: divide ${current.code} prices by about ${roughly(current.perSgd)} to get Singapore dollars.`
              : `Quick maths: multiply ${current.code} prices by about ${roughly(1 / current.perSgd)} to get Singapore dollars.`,
        },
        {
          icon: '💳',
          text: 'If a card machine asks “pay in SGD or local money?”, pick local: the SGD choice usually has a worse rate.',
        },
        { icon: '💵', text: 'Carry some cash for markets, street food, small taxis and temples.' },
        { icon: '🏧', text: 'Money changers in town usually give better rates than airports and hotels.' },
        {
          icon: '🔔',
          text: 'Before you fly, check your bank card is switched on for overseas use (some banks turn it off by default).',
        },
      ]
    : [];

  return (
    <View>
      <ImageBackground
        source={MONEY_PHOTO.photo}
        resizeMode="cover"
        style={[styles.hero, wide && styles.heroWide]}
        imageStyle={styles.fill}
      >
        <LinearGradient
          colors={['rgba(30, 14, 6, 0.72)', 'rgba(30, 14, 6, 0.45)', 'rgba(30, 14, 6, 0.75)']}
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.inner}>
          {props.header}
          <View style={[styles.main, wide && styles.mainWide]}>
            <View style={[styles.left, wide && styles.leftWide]}>
              <Appear>
                <Text
                  style={[styles.title, wide && styles.titleWide, fontsLoaded && styles.display]}
                  accessibilityRole="header"
                >
                  Money made simple
                </Text>
                <Text style={[styles.tagline, wide && styles.taglineWide]}>
                  Today&apos;s rate, both ways. Type on either side.
                </Text>
              </Appear>
              {rates ? (
                // One row to swipe sideways on phones, so the converter stays near the top
                <ScrollView
                  horizontal={!wide}
                  scrollEnabled={!wide}
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={[styles.chips, !wide && styles.chipsRow]}
                  style={!wide && styles.chipsScroll}
                >
                  {quickPicks.map((c) => {
                    const selected = c === code;
                    return (
                      <Pressable
                        key={c}
                        onPress={() => choose(c)}
                        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                          styles.chip,
                          (pressed || hovered) && styles.chipHover,
                          selected && styles.chipSelected,
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        aria-pressed={selected}
                        accessibilityLabel={byCode.get(c)?.name ?? c}
                      >
                        <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                          {flag(c)} {c}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>
            <Appear order={1}>
              <View style={[styles.cardBox, wide && styles.cardBoxWide]}>{converter}</View>
            </Appear>
          </View>
        </View>
        <Credit credit={MONEY_PHOTO.credit} style={styles.credit} />
      </ImageBackground>

      {rates && current ? (
        <View style={styles.below}>
          <Appear order={2}>
            <Text style={styles.sectionTitle}>
              🏷️ Quick prices in {current.name}
            </Text>
            <View style={styles.tiles}>
              {cheatSheet.map((local) => (
                <View key={local} style={[styles.tile, wide && styles.tileWide]}>
                  <Text style={styles.tileLocal}>
                    {format(local, localDecimals(current))} {current.code}
                  </Text>
                  <Text style={styles.tileSgd}>≈ S${sgd(local / current.perSgd)}</Text>
                </View>
              ))}
            </View>
          </Appear>

          <Appear order={3}>
            <View style={styles.tipsCard}>
              <Text style={styles.tipsTitle}>💡 Money tips</Text>
              {tips.map((tip) => (
                <View key={tip.icon} style={styles.tipRow}>
                  <Text style={styles.tipIcon}>{tip.icon}</Text>
                  <Text style={styles.tipText}>{tip.text}</Text>
                </View>
              ))}
            </View>
          </Appear>

          <Text style={styles.footnote}>
            Rates from {updated}, updated daily. Money changers and cards usually give a little less.{' '}
            <Text style={styles.link} onPress={() => Linking.openURL(rates.sourceUrl)} accessibilityRole="link">
              {rates.source}
            </Text>
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const shadow = { textShadowColor: 'rgba(0,0,0,0.45)', textShadowRadius: 10 } as const;

const styles = StyleSheet.create({
  // A photo that fills its box (the website otherwise sizes it at the file's own pixel size)
  fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  hero: { paddingBottom: 34 },
  heroWide: { minHeight: 560, paddingBottom: 48 },
  inner: { width: '100%', maxWidth: 1080, alignSelf: 'center', padding: 16 },
  main: { marginTop: 18, gap: 22 },
  mainWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 30, gap: 40 },
  left: { gap: 18 },
  leftWide: { flex: 1, maxWidth: 520 },
  display: { fontFamily: 'Fredoka_700Bold', fontWeight: 'normal' },
  title: { color: '#fff', fontSize: 44, fontWeight: '800', lineHeight: 50, ...shadow },
  titleWide: { fontSize: 68, lineHeight: 74 },
  tagline: { color: '#FFE9DC', fontSize: 16, fontWeight: '600', marginTop: 10, ...shadow },
  taglineWide: { fontSize: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipsRow: { flexWrap: 'nowrap', paddingRight: 16 },
  chipsScroll: { marginRight: -16 }, // the row runs to the screen's edge, hinting there is more to swipe
  chip: {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.7)',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipHover: { backgroundColor: 'rgba(255,255,255,0.25)' },
  chipSelected: { backgroundColor: '#fff', borderColor: '#fff' },
  chipText: { fontSize: 14, fontWeight: '700', color: '#fff' },
  chipTextSelected: { color: colors.menuSelectedText },
  cardBox: { width: '100%' },
  cardBoxWide: { width: 420 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
  loading: { marginVertical: 40 },
  error: { color: '#B00020', backgroundColor: '#FDECEE', padding: 12, borderRadius: 10, marginBottom: 12 },
  button: { backgroundColor: colors.button, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  pressed: { opacity: 0.7 },
  buttonText: { color: colors.buttonText, fontSize: 17, fontWeight: '700' },
  label: { fontSize: 13, fontWeight: '600', color: '#555', marginBottom: 4 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D5D9DE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  results: { backgroundColor: '#fff', borderRadius: 10, marginTop: 4, paddingVertical: 4 },
  result: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
  resultHover: { backgroundColor: colors.menuHover },
  resultName: { fontSize: 15, fontWeight: '600', color: '#1A1A1A' },
  resultCountries: { fontSize: 13, color: '#666' },
  muted: { color: '#666', fontSize: 13, marginTop: 6 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    backgroundColor: colors.infoBackground,
    borderRadius: 14,
    padding: 8,
  },
  unitBadge: { backgroundColor: '#fff', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 10, minWidth: 86 },
  unitText: { fontSize: 16, fontWeight: '800', color: '#1A1A1A', textAlign: 'center' },
  amount: { flex: 1, minWidth: 0, fontSize: 28, fontWeight: '800', color: '#1A1A1A', paddingVertical: 6 },
  equalsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, marginBottom: -2 },
  equalsLine: { flex: 1, height: 1, backgroundColor: '#F1E3D9' },
  equalsCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 10,
  },
  equalsText: { color: '#fff', fontSize: 20, fontWeight: '800', lineHeight: 22 },
  rateLine: { color: '#666', fontSize: 13, marginTop: 12, textAlign: 'center' },
  credit: { position: 'absolute', right: 10, bottom: 6 },
  below: { width: '100%', maxWidth: 900, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 24 },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: '#1A1A1A', marginBottom: 12 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    width: '47%',
    flexGrow: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    borderLeftWidth: 5,
    borderLeftColor: colors.button,
    paddingVertical: 14,
    paddingHorizontal: 16,
    shadowColor: '#7A3A10',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  tileWide: { width: '30%' },
  tileLocal: { fontSize: 20, fontWeight: '800', color: '#1A1A1A' },
  tileSgd: { fontSize: 16, fontWeight: '700', color: colors.menuSelectedText, marginTop: 4 },
  tipsCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginTop: 24,
    borderWidth: 1,
    borderColor: '#F2E4D9',
  },
  tipsTitle: { fontSize: 18, fontWeight: '700', color: '#111', marginBottom: 10 },
  tipRow: { flexDirection: 'row', gap: 10, paddingVertical: 6 },
  tipIcon: { fontSize: 18, width: 26 },
  tipText: { flex: 1, fontSize: 15, color: '#333', lineHeight: 21 },
  footnote: { color: '#777', fontSize: 12, marginTop: 16, marginBottom: 8 },
  link: { color: colors.link, fontWeight: '600' },
});
