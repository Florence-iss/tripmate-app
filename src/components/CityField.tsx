import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { suggestCities, type CitySuggestion } from '../api';
import { colors } from '../theme';

const WAIT_MS = 300; // ask the server once typing pauses, not on every letter

/** "Region, Country" under the city name, without repeats like "Taiwan, Taiwan" or "Chiang Mai, Chiang Mai". */
function whereText(s: CitySuggestion): string {
  const region = s.region?.trim();
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  return region && !same(region, s.city) && !same(region, s.country) ? `${region}, ${s.country}` : s.country;
}

/**
 * The City box, with matching cities listed underneath while typing. Picking one fills in the city and country,
 * so names are spelt the way the planner and weather services expect.
 * `onPhoto` draws it as a see-through search box (no label) for the top of a page, with the list floating over
 * what is below it.
 */
export function CityField(props: {
  city: string;
  onChangeCity: (city: string) => void;
  onPick: (pick: CitySuggestion) => void;
  onPhoto?: boolean;
  /** Enter was pressed (the search box picks the first suggestion then). */
  onSubmit?: (first: CitySuggestion | null) => void;
}) {
  const [suggestions, setSuggestions] = useState<CitySuggestion[]>([]);
  const [typing, setTyping] = useState(false); // only suggest after the user types, not for the starting value
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const text = props.city.trim();
    if (!typing || text.length < 2) return; // the list is hidden then (see showList)
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const found = await suggestCities(text, controller.signal);
      if (!controller.signal.aborted) setSuggestions(found);
    }, WAIT_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [props.city, typing]);

  useEffect(() => () => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
  }, []);

  function pick(choice: CitySuggestion) {
    setTyping(false);
    setSuggestions([]);
    props.onPick(choice);
  }

  // The list is hidden when it only repeats exactly what's typed
  const onlyRepeats =
    suggestions.length === 1 && suggestions[0].city.toLowerCase() === props.city.trim().toLowerCase();
  const showList = typing && props.city.trim().length >= 2 && suggestions.length > 0 && !onlyRepeats;

  const onPhoto = props.onPhoto === true;
  return (
    <View style={onPhoto ? styles.searchField : styles.field}>
      {onPhoto ? <Text style={styles.searchIcon}>⌕</Text> : <Text style={styles.label}>City</Text>}
      <TextInput
        style={onPhoto ? styles.searchInput : styles.input}
        value={props.city}
        onSubmitEditing={() => {
          if (!props.onSubmit) return;
          const first = suggestions[0] ?? null;
          setTyping(false);
          setSuggestions([]);
          props.onSubmit(first);
        }}
        returnKeyType={onPhoto ? 'search' : 'default'}
        onChangeText={(text) => {
          setTyping(true);
          props.onChangeCity(text);
        }}
        // A short delay so a tap on a suggestion still counts after the box loses focus
        onBlur={() => {
          blurTimer.current = setTimeout(() => setTyping(false), 200);
        }}
        placeholder={onPhoto ? 'Search a city, e.g. Kyoto' : 'e.g. Kyoto'}
        placeholderTextColor={onPhoto ? 'rgba(255,255,255,0.75)' : '#AAA'}
        autoCorrect={false}
        autoComplete="off"
        textContentType="addressCity"
        accessibilityLabel={onPhoto ? 'Search a city' : 'City'}
      />
      {showList ? (
        <View style={[styles.list, onPhoto && styles.listOnPhoto]} accessibilityRole="list">
          {suggestions.map((s, i) => (
            <Pressable
              key={`${s.city}|${s.country}|${s.region ?? ''}`}
              onPress={() => pick(s)}
              style={({ pressed }) => [styles.item, i > 0 && styles.divider, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`${s.city}, ${s.country}`}
            >
              <Text style={styles.city}>{s.city}</Text>
              <Text style={styles.where} numberOfLines={1}>
                {whereText(s)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 12 },
  label: { fontSize: 13, color: '#555', marginBottom: 4 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D5D9DE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  list: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D5D9DE',
    borderRadius: 10,
    marginTop: 4,
    overflow: 'hidden',
  },
  // The search box on a photo: rounded, see-through, white text
  searchField: { position: 'relative', zIndex: 10, justifyContent: 'center' },
  searchIcon: { position: 'absolute', left: 16, color: '#fff', fontSize: 22, zIndex: 1 },
  searchInput: {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.85)',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingLeft: 44,
    paddingRight: 18,
    paddingVertical: 11,
    fontSize: 16,
    color: '#fff',
  },
  listOnPhoto: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  item: { paddingHorizontal: 12, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: '#EEF0F2' },
  pressed: { backgroundColor: colors.menuHover },
  city: { fontSize: 16, color: '#111' },
  where: { fontSize: 13, color: '#666', marginTop: 1 },
});
