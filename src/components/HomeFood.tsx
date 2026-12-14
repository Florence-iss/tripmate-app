import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';

import { findHomeFood } from '../api';
import { HOME_FOODS } from '../settings';
import { colors } from '../theme';
import type { HomeFood, TripPlan } from '../types';
import { Appear } from './Look';
import { SectionHeader } from './PlanExtras';

type Restaurant = HomeFood['restaurants'][number];

/** Straight-line km between two points (for "2.1 km from your hotel"). */
function km(aLat: number, aLng: number, bLat: number, bLng: number) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** Free Google Maps directions to the restaurant (only a link: no key, no charge). */
function directions(plan: TripPlan, r: Restaurant) {
  const mode = plan.transport === 'TRANSIT' ? 'transit' : 'driving';
  const where = r.placeId
    ? `&destination=${encodeURIComponent(`${r.name}, ${plan.city}`)}&destination_place_id=${encodeURIComponent(r.placeId)}`
    : `&destination=${r.latitude},${r.longitude}`;
  return `https://www.google.com/maps/dir/?api=1${where}&travelmode=${mode}`;
}

/**
 * Picks the food the traveller misses from home: quick choices plus "Other" to type any cuisine. Used in
 * Settings and in the plan's "Food from home" section.
 */
export function HomeFoodPicker(props: { value: string; onChange: (cuisine: string) => void }) {
  const known = HOME_FOODS.some((f) => f.toLowerCase() === props.value.toLowerCase());
  const [typing, setTyping] = useState(props.value !== '' && !known);
  const [other, setOther] = useState(known ? '' : props.value);

  const useOther = () => {
    const text = other.trim().replace(/\s+/g, ' ');
    if (/^\p{L}[\p{L} '-]{1,29}$/u.test(text)) props.onChange(text);
  };

  return (
    <View style={styles.picker}>
      <View style={styles.chips}>
        {HOME_FOODS.map((food) => {
          const selected = food.toLowerCase() === props.value.toLowerCase();
          return (
            <Pressable
              key={food}
              onPress={() => {
                setTyping(false);
                props.onChange(food);
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              aria-checked={selected}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.chip,
                (pressed || hovered) && !selected && styles.chipHover,
                selected && styles.chipSelected,
              ]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{food}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setTyping(true)}
          accessibilityRole="button"
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.chip,
            (pressed || hovered || typing) && styles.chipHover,
          ]}
        >
          <Text style={styles.chipText}>Other…</Text>
        </Pressable>
      </View>
      {typing ? (
        <View style={styles.otherRow}>
          <TextInput
            style={styles.otherInput}
            value={other}
            onChangeText={setOther}
            onSubmitEditing={useOther}
            placeholder="e.g. Sri Lankan"
            placeholderTextColor="#AAA"
            maxLength={30}
            autoCorrect={false}
            accessibilityLabel="Your home food"
          />
          <Pressable onPress={useOther} accessibilityRole="button" style={styles.otherButton}>
            <Text style={styles.otherButtonText}>Use</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

/**
 * "Food from home": restaurants serving the traveller's home food (e.g. Myanmar) in the trip's city, from Google,
 * with stars, distance from the hotel and directions. Asks for the home food first if it isn't set.
 */
export function FoodFromHome(props: { plan: TripPlan; cuisine: string; onChangeCuisine: (cuisine: string) => void }) {
  const { plan, cuisine } = props;
  const [fontsLoaded] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold });
  const display = fontsLoaded ? styles.display : null;
  const [changing, setChanging] = useState(false);
  const [found, setFound] = useState<{ key: string; food: HomeFood | null; error: string | null } | null>(null);
  const key = `${cuisine}|${plan.city}|${plan.country}`.toLowerCase();

  useEffect(() => {
    if (!cuisine) return;
    let current = true;
    findHomeFood(cuisine, plan.city, plan.country)
      .then((food) => current && setFound({ key, food, error: null }))
      .catch((e: unknown) =>
        current && setFound({ key, food: null, error: e instanceof Error ? e.message : 'Search failed' }),
      );
    return () => {
      current = false;
    };
  }, [cuisine, plan.city, plan.country, key]);

  const result = found?.key === key ? found : null;
  const stay = plan.stay?.found && plan.stay.latitude !== null && plan.stay.longitude !== null ? plan.stay : null;
  const mapsSearch = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${cuisine} restaurant ${plan.city}`,
  )}`;

  return (
    <View style={styles.card}>
      <SectionHeader
        icon="🏠"
        title="Food from home"
        line={cuisine ? `${cuisine} food in ${plan.city}` : `Miss home cooking? Find it in ${plan.city}`}
        display={display}
        colors={['#E0A43A', '#B5541C']}
      />
      <View style={styles.body}>
        {!cuisine || changing ? (
          <>
            <Text style={styles.ask}>Which food do you miss from home?</Text>
            <HomeFoodPicker
              value={cuisine}
              onChange={(next) => {
                setChanging(false);
                props.onChangeCuisine(next);
              }}
            />
            <Text style={styles.small}>Kept on this device. You can change it in Settings too.</Text>
          </>
        ) : !result ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.button} />
            <Text style={styles.small}>Looking for {cuisine} restaurants in {plan.city}…</Text>
          </View>
        ) : (
          <>
            {result.error || result.food?.note ? (
              <Text style={styles.ask}>{result.error ?? result.food?.note}</Text>
            ) : null}
            {result.food?.restaurants.map((r, i) => {
              const away =
                stay && r.latitude !== null && r.longitude !== null
                  ? km(stay.latitude as number, stay.longitude as number, r.latitude, r.longitude)
                  : null;
              return (
                <Appear key={`${r.name}|${r.address}`} order={i}>
                  <View style={styles.place}>
                    <View style={styles.placeIcon}>
                      <Text style={styles.placeIconText}>🍲</Text>
                    </View>
                    <View style={styles.flex}>
                      <Text style={[styles.placeName, display && styles.displaySemi]}>{r.name}</Text>
                      <Text style={styles.placeMeta}>
                        {r.rating !== null ? `⭐ ${r.rating.toFixed(1)}` : 'No rating yet'}
                        {r.ratingCount ? ` (${r.ratingCount.toLocaleString()})` : ''}
                        {away !== null ? ` · ${away < 1 ? 'under 1' : away.toFixed(1)} km from ${stay?.name}` : ''}
                      </Text>
                      {r.address ? (
                        <Text style={styles.placeAddress} numberOfLines={2}>
                          {r.address}
                        </Text>
                      ) : null}
                      {r.latitude !== null && r.longitude !== null ? (
                        <Pressable
                          onPress={() => Linking.openURL(directions(plan, r))}
                          accessibilityRole="link"
                          accessibilityLabel={`Directions to ${r.name} in Google Maps`}
                          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                            styles.pill,
                            (pressed || hovered) && styles.pillHover,
                          ]}
                        >
                          <Text style={styles.pillText}>🧭 Directions</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                </Appear>
              );
            })}
            <View style={styles.footer}>
              <Pressable onPress={() => Linking.openURL(mapsSearch)} accessibilityRole="link" hitSlop={6}>
                <Text style={styles.link}>See more on Google Maps →</Text>
              </Pressable>
              <Pressable onPress={() => setChanging(true)} accessibilityRole="button" hitSlop={6}>
                <Text style={styles.link}>Change food</Text>
              </Pressable>
            </View>
            {result.food && result.food.restaurants.length > 0 ? (
              // Google's terms: its place data shown without a map is credited to "Google Maps"
              <Text style={styles.credit}>Google Maps</Text>
            ) : null}
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  display: { fontFamily: 'Fredoka_700Bold', fontWeight: 'normal' },
  displaySemi: { fontFamily: 'Fredoka_600SemiBold', fontWeight: 'normal' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#F0E6DF',
  },
  body: { padding: 14, gap: 10 },
  ask: { fontSize: 15, fontWeight: '600', color: '#333' },
  small: { fontSize: 13, color: '#777' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  picker: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#E9D9CF',
    backgroundColor: '#fff',
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  chipHover: { backgroundColor: colors.menuHover },
  chipSelected: { backgroundColor: colors.button, borderColor: colors.button },
  chipText: { fontSize: 14, fontWeight: '600', color: '#333' },
  chipTextSelected: { color: '#fff' },
  otherRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  otherInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D5D9DE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
  },
  otherButton: { backgroundColor: colors.button, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 16 },
  otherButtonText: { color: colors.buttonText, fontWeight: '700' },
  place: { flexDirection: 'row', gap: 12, backgroundColor: colors.page, borderRadius: 14, padding: 12 },
  placeIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FCE7C8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeIconText: { fontSize: 26 },
  placeName: { fontSize: 17, fontWeight: '700', color: '#1A1A1A', textAlign: 'left', writingDirection: 'ltr' },
  placeMeta: { fontSize: 13, color: '#7A4B12', fontWeight: '600', marginTop: 2 },
  placeAddress: { fontSize: 13, color: '#666', marginTop: 2 },
  pill: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#F3D3C2',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
    marginTop: 8,
    backgroundColor: '#fff',
  },
  pillHover: { backgroundColor: colors.menuSelected },
  pillText: { color: colors.link, fontSize: 12, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  link: { color: colors.link, fontWeight: '700', fontSize: 14 },
  credit: { fontSize: 11, color: '#999', textAlign: 'right' },
});
