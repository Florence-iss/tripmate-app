import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { loadTripDefaults, saveTripDefaults, TRIPMATE_DEFAULTS, type TripDefaults } from '../settings';
import { Appear } from './Look';
import { Choice, STYLES, TRANSPORTS, TravellersStepper } from './TripChoices';
import { colors } from '../theme';

/**
 * Settings: the planner's starting choices (travellers, style, getting around). Each change is saved straight
 * away on this device; the planner picks it up at once.
 */
export function SettingsPage(props: { onBack: () => void; onChange: (defaults: TripDefaults) => void }) {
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

  const isTripMates =
    defaults !== null &&
    defaults.travelers === TRIPMATE_DEFAULTS.travelers &&
    defaults.style === TRIPMATE_DEFAULTS.style &&
    defaults.transport === TRIPMATE_DEFAULTS.transport;

  return (
    <View>
      <Pressable onPress={props.onBack} accessibilityRole="link" style={styles.backLink} hitSlop={8}>
        <Text style={styles.backLinkText}>← Back to trip planner</Text>
      </Pressable>
      <Text style={styles.title} accessibilityRole="header">
        Settings
      </Text>

      {defaults ? (
        <Appear>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Trip defaults</Text>
            <Text style={styles.intro}>Every new plan starts with these. You can still change them for each trip.</Text>

            <TravellersStepper value={defaults.travelers} onChange={(travelers) => update({ ...defaults, travelers })} />
            <Choice label="Style" options={STYLES} value={defaults.style} onChange={(style) => update({ ...defaults, style })} />
            <Choice
              label="Getting around"
              options={TRANSPORTS}
              value={defaults.transport}
              onChange={(transport) => update({ ...defaults, transport })}
            />

            <View style={styles.footer}>
              <Text style={styles.saved}>{saved ? '✓ Saved on this device' : 'Saved on this device only'}</Text>
              {!isTripMates ? (
                <Pressable onPress={() => update(TRIPMATE_DEFAULTS)} accessibilityRole="button" hitSlop={8}>
                  <Text style={styles.reset}>Reset</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </Appear>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  backLink: { alignSelf: 'flex-start', marginBottom: 8 },
  backLinkText: { color: colors.link, fontWeight: '600', fontSize: 14 },
  title: { fontSize: 20, fontWeight: '600', color: '#0B3B5B', marginBottom: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12 },
  cardTitle: { fontSize: 17, fontWeight: '700', marginBottom: 2 },
  intro: { color: '#555', fontSize: 14, marginBottom: 12 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  saved: { color: '#666', fontSize: 13 },
  reset: { color: colors.link, fontWeight: '600', fontSize: 14 },
});
