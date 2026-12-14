import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { suggestPlaces, type PlaceSuggestion } from '../api';
import { colors } from '../theme';

const WAIT_MS = 400; // ask once typing pauses: each new search is a (capped) Google call
const MIN_LETTERS = 3;

/** The "Staying at" box: hotels and areas in the trip's city. */
export function StayField(props: { value: string; onChange: (text: string) => void; city: string; country: string }) {
  const city = props.city.trim();
  const ready = city.length >= 2 && props.country.trim().length >= 2;
  return (
    <PlaceField
      {...props}
      label="Staying at"
      placeholder={ready ? `Hotel name or area in ${city} (optional)` : 'Hotel name or area (optional)'}
    />
  );
}

/**
 * A box for a place name. Once the city and country are known, hotels, areas and places in that city whose name
 * matches what's typed are listed underneath, with their address. Picking one fills in its name, spelt the way
 * Google knows it, so the backend can find it. Typing any other name still works.
 */
export function PlaceField(props: {
  value: string;
  onChange: (text: string) => void;
  city: string;
  country: string;
  label: string;
  placeholder: string;
  /** Enter was pressed. */
  onSubmit?: () => void;
  /** A hint was picked (after its name was filled in). */
  onPick?: (choice: PlaceSuggestion) => void;
  autoFocus?: boolean;
  /** Draws the label (true) or only uses it for screen readers (false). */
  showLabel?: boolean;
}) {
  const [suggestions, setSuggestions] = useState<{ key: string; list: PlaceSuggestion[] } | null>(null);
  const [typing, setTyping] = useState(false); // only suggest after the user types
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const text = props.value.trim();
  const city = props.city.trim();
  const country = props.country.trim();
  const ready = city.length >= 2 && country.length >= 2;
  const key = `${city}|${country}|${text}`.toLowerCase();

  useEffect(() => {
    if (!typing || !ready || text.length < MIN_LETTERS) return; // the list is hidden then (see showList)
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const found = await suggestPlaces(text, city, country, controller.signal);
      if (!controller.signal.aborted) setSuggestions({ key, list: found });
    }, WAIT_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, city, country, key, ready, typing]);

  useEffect(() => () => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
  }, []);

  function pick(choice: PlaceSuggestion) {
    setTyping(false);
    setSuggestions(null);
    props.onChange(choice.name);
    props.onPick?.(choice);
  }

  // Only this search's answer (not an older one), and not when it only repeats exactly what's typed
  const list = suggestions?.key === key ? suggestions.list : [];
  const onlyRepeats = list.length === 1 && list[0].name.toLowerCase() === text.toLowerCase();
  const showList = typing && ready && text.length >= MIN_LETTERS && list.length > 0 && !onlyRepeats;

  return (
    <View style={props.showLabel === false ? null : styles.field}>
      {props.showLabel === false ? null : <Text style={styles.label}>{props.label}</Text>}
      <TextInput
        style={styles.input}
        value={props.value}
        onChangeText={(next) => {
          setTyping(true);
          props.onChange(next);
        }}
        // A short delay so a tap on a hint still counts after the box loses focus
        onBlur={() => {
          blurTimer.current = setTimeout(() => setTyping(false), 200);
        }}
        onSubmitEditing={() => {
          setTyping(false);
          props.onSubmit?.();
        }}
        placeholder={props.placeholder}
        placeholderTextColor="#AAA"
        autoCorrect={false}
        autoComplete="off"
        autoFocus={props.autoFocus}
        accessibilityLabel={props.label}
      />
      {showList ? (
        <View style={styles.list} accessibilityRole="list">
          {list.map((s, i) => (
            <Pressable
              key={`${s.name}|${s.address}`}
              onPress={() => pick(s)}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.item,
                i > 0 && styles.divider,
                (pressed || hovered) && styles.pressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={s.address ? `${s.name}, ${s.address}` : s.name}
            >
              <Text style={styles.pin}>📍</Text>
              <View style={styles.flex}>
                <Text style={styles.name} numberOfLines={1}>
                  {s.name}
                </Text>
                {s.address ? (
                  <Text style={styles.address} numberOfLines={1}>
                    {s.address}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
          {/* Google's terms: its place data shown without a map is credited to "Google Maps" */}
          <Text style={styles.powered}>Google Maps</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 12 },
  flex: { flex: 1 },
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
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: '#EEF0F2' },
  pressed: { backgroundColor: colors.menuHover },
  pin: { fontSize: 16 },
  name: { fontSize: 16, color: '#111' },
  address: { fontSize: 13, color: '#666', marginTop: 1 },
  powered: { fontSize: 11, color: '#999', textAlign: 'right', paddingHorizontal: 12, paddingBottom: 6 },
});
