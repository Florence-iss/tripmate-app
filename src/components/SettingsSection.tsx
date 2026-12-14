import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { loadTripDefaults, saveTripDefaults, TRIPMATE_DEFAULTS, type TripDefaults } from '../settings';
import { HomeFoodPicker } from './HomeFood';
import { Choice, STYLES, TRANSPORTS, TravellersStepper } from './TripChoices';
import { colors } from '../theme';

/**
 * Settings, opened inside the ☰ menu: the planner's starting choices (travellers, style, getting around). Each
 * change is saved straight away on this device; the planner behind the menu picks it up at once.
 */
export function SettingsSection(props: {
  onChange: (defaults: TripDefaults) => void;
  homeFood: string;
  onHomeFoodChange: (cuisine: string) => void;
}) {
  const [defaults, setDefaults] = useState<TripDefaults | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadTripDefaults().then(setDefaults);
  }, []);

  function update(next: TripDefaults) {
    setDefaults(next);
    props.onChange(next);
    saveTripDefaults(next)
      .then(() => setSaved(true))
      .catch(() => setSaved(false));
  }

  if (!defaults) return null;

  const isTripMates =
    defaults.travelers === TRIPMATE_DEFAULTS.travelers &&
    defaults.style === TRIPMATE_DEFAULTS.style &&
    defaults.transport === TRIPMATE_DEFAULTS.transport;

  return (
    <View>
      <Text style={styles.title}>Trip defaults</Text>
      <Text style={styles.intro}>Every new plan starts with these. You can still change them for each trip.</Text>

      <TravellersStepper value={defaults.travelers} onChange={(travelers) => update({ ...defaults, travelers })} />
      <Choice label="Style" options={STYLES} value={defaults.style} onChange={(style) => update({ ...defaults, style })} />
      <Choice
        label="Getting around"
        options={TRANSPORTS}
        value={defaults.transport}
        onChange={(transport) => update({ ...defaults, transport })}
      />

      <Text style={[styles.title, styles.gap]}>Food from home</Text>
      <Text style={styles.intro}>Each plan lists restaurants with this food in the city you visit.</Text>
      <HomeFoodPicker value={props.homeFood} onChange={props.onHomeFoodChange} />
      {props.homeFood ? (
        <Pressable onPress={() => props.onHomeFoodChange('')} accessibilityRole="button" hitSlop={8}>
          <Text style={[styles.reset, styles.clear]}>Don’t show food from home</Text>
        </Pressable>
      ) : null}

      <View style={styles.footer}>
        <Text style={styles.saved}>{saved ? '✓ Saved on this device' : 'Saved on this device only'}</Text>
        {!isTripMates ? (
          <Pressable onPress={() => update(TRIPMATE_DEFAULTS)} accessibilityRole="button" hitSlop={8}>
            <Text style={styles.reset}>Reset</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 15, fontWeight: '700', color: '#222', marginBottom: 2 },
  intro: { color: '#555', fontSize: 13, marginBottom: 12 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  saved: { color: '#666', fontSize: 13 },
  reset: { color: colors.link, fontWeight: '600', fontSize: 14 },
  gap: { marginTop: 14 },
  clear: { marginTop: 8 },
});
