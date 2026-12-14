import { useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';

import { colors } from '../theme';
import type { TripPlan } from '../types';
import { dishPhotos, type CityPhoto } from '../wikipedia';
import { Credit } from './Hero';
import { Appear } from './Look';

const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Matches only at the start of a word, so "ice" doesn't match "spiced" or "rice" match "price". */
const startsWord = (pattern: RegExp) => new RegExp(`\\b(?:${pattern.source})`);

/** A picture for a thing to bring, from its words; a tick if nothing fits. */
function bringIcon(item: string) {
  const s = item.toLowerCase();
  const icons: [RegExp, string][] = [
    [/umbrella|rain|poncho/, '☂️'],
    [/sun ?screen|sun ?cream|spf/, '🧴'],
    [/hat|cap/, '🧢'],
    [/sunglass/, '🕶️'],
    [/shoe|sandal|boot|footwear/, '👟'],
    [/adapter|plug|charger|power/, '🔌'],
    [/jacket|coat|sweater|fleece|warm|layer|thermal/, '🧥'],
    [/scarf|shawl|sarong|cover|modest|long sleeve|trousers|pants|skirt|clothes|clothing|shirt/, '👕'],
    [/water|bottle|hydrat/, '💧'],
    [/insect|mosquito|repellent|bug/, '🦟'],
    [/cash|money|coin|card/, '💵'],
    [/medicine|medic|tablet|first aid|plaster/, '💊'],
    [/tissue|wipe|sanitiser|sanitizer|toilet/, '🧻'],
    [/bag|backpack|tote/, '🎒'],
    [/swim|beach|towel/, '🩱'],
    [/camera|photo/, '📷'],
    [/passport|visa|document|id\b/, '🛂'],
    [/mask/, '😷'],
  ];
  return icons.find(([pattern]) => startsWord(pattern).test(s))?.[1] ?? '✔️';
}

/**
 * A picture for a dish: from its name first, then its description; a plate if nothing fits. Kinds of dish (salad,
 * soup…) come before drinks, so "tea leaf salad" is a salad, not bubble tea.
 */
function foodIcon(name: string, description: string) {
  const icons: [RegExp, string][] = [
    [/salad|som tam|thoke|kerabu|rojak|gado-gado/, '🥗'],
    [/laksa|noodle|ramen|udon|soba|pho|mee|mie|pad thai|khao soi|spaghetti|pasta/, '🍜'],
    [/curry|rendang|masala/, '🍛'],
    [/satay|sate|skewer|yakitori|kebab/, '🍢'],
    [/dumpling|gyoza|dim sum|bao|momo/, '🥟'],
    [/sushi|sashimi/, '🍣'],
    [/rice|nasi|biryani|risotto|paella/, '🍚'],
    [/roti|bread|naan|prata|pastry|croissant|bun\b/, '🫓'],
    [/cendol|ice|shaved|dessert|sweet|cake|pudding|kuih|mochi|gelato/, '🍧'],
    [/coffee|kopi|espresso/, '☕'],
    [/tea|teh|chai|boba/, '🧋'],
    [/soup|broth|stew|tom yum/, '🍲'],
    [/crab|prawn|shrimp|lobster|seafood|oyster|clam/, '🦐'],
    [/fish|otak|salmon|tuna/, '🐟'],
    [/chicken|duck|wings/, '🍗'],
    [/pork|beef|steak|bbq|barbecue|grill|meat/, '🥩'],
    [/taco|burrito/, '🌮'],
    [/pizza/, '🍕'],
    [/papaya/, '🥗'],
    [/fruit|durian|mango/, '🥭'],
    [/cheese|fondue/, '🧀'],
  ];
  const match = (text: string) => icons.find(([pattern]) => startsWord(pattern).test(text.toLowerCase()))?.[1];
  return match(name) ?? match(description) ?? '🍽️';
}

/** A colourful header for a plan section: a warm gradient with a big title and a short line under it. */
export function SectionHeader(props: { icon: string; title: string; line: string; display: object | null; colors: [string, string] }) {
  return (
    <LinearGradient colors={props.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.header}>
      <Text style={styles.headerIcon}>{props.icon}</Text>
      <View style={styles.flex}>
        <Text style={[styles.headerTitle, props.display]}>{props.title}</Text>
        <Text style={styles.headerLine}>{props.line}</Text>
      </View>
    </LinearGradient>
  );
}

/** "Things to bring" as tiles to tick off (ticks are only kept while the plan is open), plus the full packing list. */
export function ThingsToBring(props: { plan: TripPlan; onPackingList: () => void }) {
  const { plan } = props;
  const [fontsLoaded] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold });
  const display = fontsLoaded ? styles.display : null;
  const [ticked, setTicked] = useState<Set<string>>(() => new Set());
  if (plan.thingsToBring.length === 0) return null;
  const month = MONTHS_LONG[+plan.startDate.slice(5, 7) - 1];

  function toggle(item: string) {
    setTicked((old) => {
      const next = new Set(old);
      if (next.has(item)) next.delete(item);
      else next.add(item);
      return next;
    });
  }

  return (
    <View style={styles.card}>
      <SectionHeader
        icon="🎒"
        title="Don’t forget"
        line={`For ${plan.city} in ${month} · ${ticked.size} of ${plan.thingsToBring.length} packed`}
        display={display}
        colors={['#FFB088', '#F2763B']}
      />
      <View style={styles.body}>
        <View style={styles.tiles}>
          {plan.thingsToBring.map((item, i) => {
            const done = ticked.has(item);
            return (
              <Appear key={item} order={i}>
                <Pressable
                  onPress={() => toggle(item)}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: done }}
                  aria-checked={done}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.bringTile,
                    (pressed || hovered) && styles.bringTileHover,
                    done && styles.bringTileDone,
                  ]}
                >
                  <View style={[styles.bringIcon, done && styles.bringIconDone]}>
                    <Text style={styles.bringIconText}>{done ? '✓' : bringIcon(item)}</Text>
                  </View>
                  <Text style={[styles.bringText, done && styles.bringTextDone]}>{item}</Text>
                </Pressable>
              </Appear>
            );
          })}
        </View>
        <Pressable
          onPress={props.onPackingList}
          accessibilityRole="button"
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
            styles.outline,
            (pressed || hovered) && styles.outlineHover,
          ]}
        >
          <Text style={styles.outlineText}>Make the full packing list →</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** "Must-try food" as cards with a picture and a button that finds the dish in the city on Google Maps. */
export function MustTryFood(props: { plan: TripPlan }) {
  const { plan } = props;
  const [fontsLoaded] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold });
  const display = fontsLoaded ? styles.display : null;
  // Real photos of the dishes from Wikipedia where it has a clear match; the others keep their icon
  const [photos, setPhotos] = useState<{ key: string; found: Map<string, CityPhoto> } | null>(null);
  const namesKey = plan.mustTryFood.map((f) => f.name).join('|');
  useEffect(() => {
    let current = true;
    dishPhotos(namesKey.split('|')).then((found) => {
      if (current) setPhotos({ key: namesKey, found });
    });
    return () => {
      current = false;
    };
  }, [namesKey]);
  const photoOf = (name: string) => (photos?.key === namesKey ? photos.found.get(name) : undefined);
  if (plan.mustTryFood.length === 0) return null;

  return (
    <View style={styles.card}>
      <SectionHeader
        icon="🍜"
        title="Must-try food"
        line={`Local favourites in ${plan.city}`}
        display={display}
        colors={['#F7A23B', '#D9480F']}
      />
      <View style={[styles.body, styles.foods]}>
        {plan.mustTryFood.map((food, i) => {
          const photo = photoOf(food.name);
          return (
            <Appear key={food.name} order={i}>
              <View style={styles.food}>
                {photo ? (
                  <Image
                    source={{ uri: photo.uri }}
                    style={styles.foodPhoto}
                    resizeMode="cover"
                    accessibilityLabel={`Photo of ${food.name}`}
                  />
                ) : (
                  <View style={styles.foodIcon}>
                    <Text style={styles.foodIconText}>{foodIcon(food.name, food.description)}</Text>
                  </View>
                )}
                <View style={styles.flex}>
                  <Text style={[styles.foodName, display && styles.displaySemi]}>{food.name}</Text>
                  <Text style={styles.foodText}>{food.description}</Text>
                  <Pressable
                    onPress={() =>
                      Linking.openURL(
                        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${food.name} ${plan.city}`)}`,
                      )
                    }
                    accessibilityRole="link"
                    accessibilityLabel={`Find ${food.name} in ${plan.city} on Google Maps`}
                    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                      styles.pill,
                      (pressed || hovered) && styles.pillHover,
                    ]}
                  >
                    <Text style={styles.pillText}>📍 Find it nearby</Text>
                  </Pressable>
                  {photo && <Credit credit={photo.credit} style={styles.foodCredit} />}
                </View>
              </View>
            </Appear>
          );
        })}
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  headerIcon: { fontSize: 34 },
  headerTitle: { color: '#fff', fontSize: 24, fontWeight: '800' },
  headerLine: { color: 'rgba(255,255,255,0.95)', fontSize: 13, fontWeight: '600' },
  body: { padding: 14, gap: 12 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bringTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.page,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#F0E6DF',
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 14,
  },
  bringTileHover: { borderColor: '#F3C2A6' },
  bringTileDone: { backgroundColor: '#EAF6EF', borderColor: '#BFE3CD' },
  bringIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bringIconDone: { backgroundColor: '#1E8E5A' },
  bringIconText: { fontSize: 15, color: '#fff', fontWeight: '800' },
  bringText: { fontSize: 14, color: '#222', fontWeight: '600' },
  bringTextDone: { color: '#5D7F6B', textDecorationLine: 'line-through' },
  outline: {
    alignSelf: 'flex-start',
    borderWidth: 2,
    borderColor: colors.button,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 18,
  },
  outlineHover: { backgroundColor: colors.menuSelected },
  outlineText: { color: colors.button, fontWeight: '800', fontSize: 14 },
  foods: { gap: 10 },
  food: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.page,
    borderRadius: 14,
    padding: 12,
  },
  foodIcon: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: '#FFE3D1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  foodIconText: { fontSize: 28 },
  foodPhoto: { width: 72, height: 72, borderRadius: 14, backgroundColor: '#FFE3D1' },
  // Plain grey text: no shadow (the photo banners' credits have one)
  foodCredit: { color: '#8A8A8A', fontSize: 11, marginTop: 6, textShadowColor: 'rgba(0,0,0,0)', textShadowRadius: 1 },
  foodName: { fontSize: 18, fontWeight: '700', color: '#1A1A1A' },
  foodText: { fontSize: 14, color: '#555', lineHeight: 20, marginTop: 2 },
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
});
