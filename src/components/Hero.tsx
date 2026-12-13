import { useEffect, useState, type ReactNode } from 'react';
import {
  Image,
  ImageBackground,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import {
  FAMOUS_PLACES,
  HERO_CREDIT,
  HERO_PHOTO,
  type FamousPlace,
  type PageBannerInfo,
  type PhotoCredit,
} from '../places';
import { colors } from '../theme';
import { Appear, useReducedMotion } from './Look';

const CARDS = 3;
const ROTATE_EVERY_MS = 7000;
const WIDE = 720; // wider than this: big headline and card descriptions

/**
 * The top of the home page: a big landscape photo with the headline and a "Start planning" button, then three
 * cards that rotate through famous places every few seconds. Tapping a card fills in the planner.
 * Rotation pauses while the mouse is over the cards, and is off when the device asks for less motion
 * (the ‹ › buttons still work).
 */
export function Hero(props: { header: ReactNode; onStart: () => void; onPick: (place: FamousPlace) => void }) {
  const { width } = useWindowDimensions();
  const wide = width > WIDE;
  const reduced = useReducedMotion();
  const [start, setStart] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reduced || paused) return;
    const timer = setInterval(() => setStart((s) => (s + CARDS) % FAMOUS_PLACES.length), ROTATE_EVERY_MS);
    return () => clearInterval(timer);
  }, [reduced, paused]);

  const shown = Array.from({ length: CARDS }, (_, i) => FAMOUS_PLACES[(start + i) % FAMOUS_PLACES.length]);
  const step = (by: number) => setStart((s) => (s + by * CARDS + FAMOUS_PLACES.length * CARDS) % FAMOUS_PLACES.length);

  return (
    <View>
      <ImageBackground
        source={HERO_PHOTO}
        resizeMode="cover"
        style={[styles.hero, wide && styles.heroWide]}
        imageStyle={styles.fill}
      >
        <LinearGradient
          colors={['rgba(24, 14, 8, 0.62)', 'rgba(24, 14, 8, 0.28)', 'rgba(24, 14, 8, 0.55)']}
          locations={[0, 0.5, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.inner}>
          {props.header}
          <View style={styles.headline}>
            <Text style={[styles.title, wide && styles.titleWide]} accessibilityRole="header">
              YOUR NEXT TRIP
            </Text>
            <Text style={[styles.subtitle, wide && styles.subtitleWide]}>
              Day by day, with real places, prices and weather
            </Text>
            <Pressable
              onPress={props.onStart}
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.start,
                (pressed || hovered) && styles.startActive,
              ]}
              accessibilityRole="button"
            >
              <Text style={styles.startText}>START PLANNING</Text>
            </Pressable>
          </View>
        </View>
        <Credit credit={HERO_CREDIT} style={[styles.heroCredit, wide && styles.heroCreditWide]} />
      </ImageBackground>

      <View
        style={[styles.cardsArea, wide && styles.cardsAreaWide]}
        // Pauses the rotation while the mouse is over the cards (website only)
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <View style={styles.cards}>
          {shown.map((place, i) => (
            <View key={`${start}-${place.key}`} style={styles.cardSlot}>
              <Appear order={i}>
                <PlaceCard place={place} wide={wide} onPick={() => props.onPick(place)} />
              </Appear>
            </View>
          ))}
        </View>
        <View style={styles.pager}>
          <Pressable onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel="Previous places" hitSlop={8}>
            <Text style={styles.pagerArrow}>‹</Text>
          </Pressable>
          <Text style={styles.pagerText}>Tap a place to plan a trip there</Text>
          <Pressable onPress={() => step(1)} accessibilityRole="button" accessibilityLabel="More places" hitSlop={8}>
            <Text style={styles.pagerArrow}>›</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * The top of My trips, Packing and Money: a wide photo with the menu and tabs on it, and the page's title and
 * tagline in big white letters, in the same style as the home page.
 */
export function PageBanner(props: { header: ReactNode; banner: PageBannerInfo }) {
  const { width } = useWindowDimensions();
  const wide = width > WIDE;
  return (
    <ImageBackground
      source={props.banner.photo}
      resizeMode="cover"
      style={[styles.banner, wide && styles.bannerWide]}
      imageStyle={styles.fill}
    >
      <LinearGradient
        colors={['rgba(24, 14, 8, 0.6)', 'rgba(24, 14, 8, 0.3)', 'rgba(24, 14, 8, 0.6)']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.inner}>
        {props.header}
        <Appear>
          <View style={styles.bannerText}>
            <Text style={[styles.bannerTitle, wide && styles.bannerTitleWide]} accessibilityRole="header">
              {props.banner.title}
            </Text>
            <Text style={[styles.subtitle, wide && styles.subtitleWide]}>{props.banner.tagline}</Text>
          </View>
        </Appear>
      </View>
      <Credit credit={props.banner.credit} style={styles.bannerCredit} />
    </ImageBackground>
  );
}

function PlaceCard(props: { place: FamousPlace; wide: boolean; onPick: () => void }) {
  const { place } = props;
  return (
    <Pressable
      onPress={props.onPick}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
        styles.card,
        (pressed || hovered) && styles.cardActive,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Plan a trip to ${place.name}, ${place.country}`}
    >
      <View style={styles.cardPhoto}>
        <Image source={place.photo} style={styles.fill} resizeMode="cover" accessibilityIgnoresInvertColors />
        <Credit credit={place.credit} style={styles.cardCredit} />
      </View>
      <View style={styles.cardBody}>
        <Text style={[styles.cardName, props.wide && styles.cardNameWide]} numberOfLines={1}>
          {place.name.toUpperCase()}
        </Text>
        <Text style={styles.cardCountry} numberOfLines={1}>
          {place.country}
        </Text>
        {props.wide ? (
          <Text style={styles.cardBlurb} numberOfLines={2}>
            {place.blurb}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** The photographer and licence, which the photos' free licences ask us to show. Opens the photo's page. */
export function Credit(props: { credit: PhotoCredit; style: StyleProp<TextStyle> }) {
  return (
    <Text
      style={[styles.credit, props.style]}
      onPress={() => Linking.openURL(props.credit.url)}
      accessibilityRole="link"
      numberOfLines={2}
    >
      Photo: {props.credit.artist}, {props.credit.license}
    </Text>
  );
}

const styles = StyleSheet.create({
  // A photo that fills its box (the website otherwise sizes it at the file's own pixel size)
  fill: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  hero: { minHeight: 440, paddingBottom: 96 },
  heroWide: { minHeight: 560, paddingBottom: 130 },
  inner: { width: '100%', maxWidth: 1080, alignSelf: 'center', padding: 16 },
  headline: { alignItems: 'center', marginTop: 28 },
  title: {
    color: '#fff',
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 5,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowRadius: 12,
  },
  titleWide: { fontSize: 58, letterSpacing: 12 },
  subtitle: {
    color: '#FFE9DC',
    fontSize: 15,
    fontStyle: 'italic',
    fontWeight: '600',
    letterSpacing: 1.5,
    textAlign: 'center',
    marginTop: 8,
  },
  subtitleWide: { fontSize: 19, letterSpacing: 3 },
  start: { backgroundColor: colors.button, paddingVertical: 14, paddingHorizontal: 28, borderRadius: 4, marginTop: 24 },
  startActive: { backgroundColor: '#B83C0C' },
  startText: { color: colors.buttonText, fontWeight: '800', letterSpacing: 3, fontSize: 15 },
  credit: { color: 'rgba(255,255,255,0.85)', fontSize: 10, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  // Just above where the place cards overlap the photo
  heroCredit: { position: 'absolute', right: 12, bottom: 90 },
  heroCreditWide: { bottom: 116 },
  cardsArea: { width: '100%', maxWidth: 1000, alignSelf: 'center', paddingHorizontal: 12, marginTop: -84 },
  cardsAreaWide: { marginTop: -110, paddingHorizontal: 24 },
  cards: { flexDirection: 'row', gap: 10 },
  cardSlot: { flex: 1, minWidth: 0 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 6,
    overflow: 'hidden',
    shadowColor: '#3A1A08',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  cardActive: { transform: [{ translateY: -3 }], shadowOpacity: 0.28 },
  cardPhoto: { width: '100%', aspectRatio: 3 / 2, overflow: 'hidden', backgroundColor: '#EADFD6' },
  cardCredit: { position: 'absolute', left: 6, right: 6, bottom: 3, fontSize: 8 },
  cardBody: { paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center' },
  cardName: { fontSize: 13, fontWeight: '800', letterSpacing: 1.5, color: '#1F1A17' },
  cardNameWide: { fontSize: 17, letterSpacing: 3 },
  cardCountry: { fontSize: 12, color: colors.menuSelectedText, fontWeight: '600', marginTop: 1 },
  cardBlurb: { fontSize: 13, color: '#666', textAlign: 'center', marginTop: 6, lineHeight: 18 },
  banner: { paddingBottom: 26 },
  bannerWide: { paddingBottom: 40 },
  bannerText: { alignItems: 'center', marginTop: 12 },
  bannerTitle: {
    color: '#fff',
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 5,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowRadius: 12,
  },
  bannerTitleWide: { fontSize: 44, letterSpacing: 10 },
  bannerCredit: { position: 'absolute', right: 10, bottom: 4 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 10 },
  pagerArrow: { fontSize: 26, color: colors.menuSelectedText, paddingHorizontal: 8, lineHeight: 28 },
  pagerText: { color: '#7A6A60', fontSize: 13 },
});
