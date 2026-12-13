import { useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { getRates } from '../api';
import { colors } from '../theme';
import type { CurrencyRate, MoneyRates } from '../types';
import { Appear } from './Look';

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
  onBack: () => void;
}) {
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

  return (
    <View>
      <Pressable onPress={props.onBack} accessibilityRole="link" style={styles.backLink} hitSlop={8}>
        <Text style={styles.backLinkText}>← Back to trip planner</Text>
      </Pressable>
      <Text style={styles.title} accessibilityRole="header">
        Money converter
      </Text>
      <Text style={styles.intro}>A rough guide with today&apos;s rate. Type on either side.</Text>

      {loading ? <ActivityIndicator style={styles.loading} /> : null}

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
            placeholder={`${current.name} (${current.code}) · type to change, e.g. Japan or baht`}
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
                    {c.name} ({c.code})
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

          <View style={styles.chips}>
            {quickPicks.map((c) => {
              const selected = c === code;
              return (
                <Pressable
                  key={c}
                  onPress={() => choose(c)}
                  style={[styles.chip, selected && styles.chipSelected]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  accessibilityLabel={byCode.get(c)?.name ?? c}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{c}</Text>
                </Pressable>
              );
            })}
          </View>

          <Appear>
            <View style={styles.card}>
              <Text style={styles.currencyName}>{current.name}</Text>
              <View style={styles.amountRow}>
                <TextInput
                  style={[styles.input, styles.amount]}
                  value={localText}
                  onChangeText={typeLocal}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  accessibilityLabel={`Amount in ${current.name}`}
                />
                <Text style={styles.unit}>{current.code}</Text>
              </View>
              <Text style={styles.equals}>=</Text>
              <View style={styles.amountRow}>
                <TextInput
                  style={[styles.input, styles.amount]}
                  value={sgdText}
                  onChangeText={typeSgd}
                  keyboardType="decimal-pad"
                  inputMode="decimal"
                  accessibilityLabel="Amount in Singapore dollars"
                />
                <Text style={styles.unit}>S$</Text>
              </View>
              <Text style={styles.rateLine}>
                S$1 = {format(current.perSgd, current.perSgd >= 50 ? 2 : 4)} {current.code} · 1 {current.code} = S$
                {format(1 / current.perSgd, 1 / current.perSgd < 0.01 ? 6 : 4)}
              </Text>
            </View>
          </Appear>

          <Appear order={1}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Quick prices</Text>
              {cheatSheet.map((local) => (
                <View key={local} style={styles.cheatRow}>
                  <Text style={styles.cheatLocal}>
                    {format(local, localDecimals(current))} {current.code}
                  </Text>
                  <Text style={styles.cheatSgd}>S${sgd(local / current.perSgd)}</Text>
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
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backLink: { alignSelf: 'flex-start', marginBottom: 8 },
  backLinkText: { color: '#0B5CAD', fontWeight: '600', fontSize: 14 },
  title: { fontSize: 20, fontWeight: '600', color: '#0B3B5B', marginBottom: 4 },
  intro: { color: '#555', fontSize: 14, marginBottom: 12 },
  loading: { marginVertical: 24 },
  error: { color: '#B00020', backgroundColor: '#FDECEE', padding: 12, borderRadius: 10, marginBottom: 12 },
  button: { backgroundColor: colors.button, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  pressed: { opacity: 0.7 },
  buttonText: { color: colors.buttonText, fontSize: 17, fontWeight: '700' },
  label: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 4 },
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10, marginBottom: 14 },
  chip: {
    borderWidth: 1.5,
    borderColor: '#D5D9DE',
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipSelected: { backgroundColor: colors.button, borderColor: colors.button },
  chipText: { fontSize: 14, fontWeight: '600', color: '#333' },
  chipTextSelected: { color: colors.buttonText },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12 },
  cardTitle: { fontSize: 17, fontWeight: '700', marginBottom: 6 },
  currencyName: { fontSize: 17, fontWeight: '700', marginBottom: 8 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  amount: { flex: 1, fontSize: 22, fontWeight: '700' },
  unit: { width: 48, fontSize: 17, fontWeight: '700', color: '#333' },
  equals: { fontSize: 20, color: '#999', textAlign: 'center', marginVertical: 4, marginRight: 58 },
  rateLine: { color: '#666', fontSize: 13, marginTop: 10 },
  cheatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#F1EEEB',
  },
  cheatLocal: { fontSize: 15, color: '#1A1A1A' },
  cheatSgd: { fontSize: 15, fontWeight: '700', color: colors.menuSelectedText },
  footnote: { color: '#777', fontSize: 12, marginBottom: 24 },
  link: { color: '#0B5CAD', fontWeight: '600' },
});
