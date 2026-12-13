import { useState, type ReactNode } from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from '@expo-google-fonts/fredoka';

import type { CitySuggestion } from '../api';
import { PACKING_PHOTO } from '../places';
import { CityField } from './CityField';
import { Credit } from './Hero';
import { Appear } from './Look';

const WIDE = 760; // wider than this: tips on the right, bigger title

/**
 * The top of the Packing page: a photo above the clouds with a city search box, a big "Pack smart" title, a
 * "Make my list" button, a "Packing tips" link on the right and a short "About" at the bottom.
 * Searching only fills in the form below (making the list is still the button's job, as it can use AI).
 */
export function PackingHero(props: {
  header: ReactNode;
  onPickCity: (pick: CitySuggestion | { city: string; country: null }) => void;
  onStart: () => void;
  onTips: () => void;
}) {
  const { width } = useWindowDimensions();
  const wide = width > WIDE;
  const [fontsLoaded] = useFonts({ Fredoka_600SemiBold, Fredoka_700Bold });
  const [search, setSearch] = useState('');
  const [aboutOpen, setAboutOpen] = useState(false);
  const display = fontsLoaded ? styles.display : null; // the system font until Fredoka has loaded

  function pick(choice: CitySuggestion) {
    setSearch(`${choice.city}, ${choice.country}`);
    props.onPickCity(choice);
  }

  return (
    <ImageBackground
      source={PACKING_PHOTO.photo}
      resizeMode="cover"
      style={[styles.hero, wide && styles.heroWide]}
      imageStyle={styles.fill}
    >
      <LinearGradient
        colors={['rgba(20, 16, 30, 0.6)', 'rgba(20, 16, 30, 0.2)', 'rgba(20, 16, 30, 0.7)']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.inner}>
        {props.header}

        <View style={[styles.main, wide && styles.mainWide]}>
          <View style={[styles.left, wide && styles.leftWide]}>
            <View style={styles.search}>
              <CityField
                city={search}
                onChangeCity={setSearch}
                onPick={pick}
                onPhoto
                onSubmit={(first) => {
                  if (first) pick(first);
                  else if (search.trim()) props.onPickCity({ city: search.trim(), country: null });
                }}
              />
            </View>

            <Appear>
              <Text style={[styles.title, wide && styles.titleWide, display]} accessibilityRole="header">
                Pack smart
              </Text>
              <Text style={[styles.titleSmall, wide && styles.titleSmallWide, display]}>for every trip</Text>
            </Appear>

            <Pressable
              onPress={props.onStart}
              accessibilityRole="button"
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.outline, (pressed || hovered) && styles.outlineActive]}
            >
              <Text style={styles.outlineText}>MAKE MY LIST</Text>
            </Pressable>
          </View>

          <Appear order={2}>
            <Pressable
              onPress={props.onTips}
              accessibilityRole="button"
              accessibilityLabel="Packing tips"
              style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                styles.tips,
                wide && styles.tipsWide,
                (pressed || hovered) && styles.tipsActive,
              ]}
            >
              <View style={styles.tipsCircle}>
                <Text style={styles.tipsIcon}>💡</Text>
              </View>
              <View style={styles.tipsTextBox}>
                <Text style={[styles.tipsTitle, display]}>Packing tips</Text>
                <Text style={styles.small}>
                  Roll, don&apos;t fold. Power banks go in your hand luggage. Four more travel tricks below.
                </Text>
              </View>
            </Pressable>
          </Appear>
        </View>

        <View style={[styles.about, wide && styles.aboutWide]}>
          <Text style={styles.aboutTitle}>ABOUT</Text>
          <Text style={styles.small}>
            Three lists in one: must-packs for the city and month, things for the real weather forecast, and the
            essentials everyone forgets.{' '}
            {aboutOpen ? (
              <Text>
                The must-packs are written by AI once per city and month, then shared by everyone, so most come back in
                a second. The weather list follows the forecast for your dates. Your ticks stay on this device.{' '}
              </Text>
            ) : null}
            <Text style={styles.readMore} onPress={() => setAboutOpen((open) => !open)} accessibilityRole="button">
              {aboutOpen ? 'SHOW LESS' : 'READ MORE…'}
            </Text>
          </Text>
        </View>
      </View>
      <Credit credit={PACKING_PHOTO.credit} style={styles.credit} />
    </ImageBackground>
  );
}

const shadow = {
  textShadowColor: 'rgba(0,0,0,0.45)',
  textShadowRadius: 10,
} as const;

const styles = StyleSheet.create({
  // A photo that fills its box (the website otherwise sizes it at the file's own pixel size)
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  hero: { paddingBottom: 34 },
  heroWide: { minHeight: 600, paddingBottom: 44 },
  inner: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
    padding: 16,
    flexGrow: 1,
  },
  // Above the About text, so the city suggestions float over it (every box on the website is its own layer)
  main: { marginTop: 18, gap: 26, zIndex: 10 },
  mainWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 34,
  },
  left: { gap: 18, zIndex: 10 },
  leftWide: { flexShrink: 1, maxWidth: 560 },
  search: { maxWidth: 380, zIndex: 10 },
  display: { fontFamily: 'Fredoka_700Bold', fontWeight: 'normal' },
  title: {
    color: '#fff',
    fontSize: 46,
    fontWeight: '800',
    lineHeight: 52,
    ...shadow,
  },
  titleWide: { fontSize: 72, lineHeight: 80 },
  titleSmall: {
    color: '#fff',
    fontSize: 27,
    fontWeight: '700',
    lineHeight: 32,
    ...shadow,
  },
  titleSmallWide: { fontSize: 40, lineHeight: 46 },
  outline: {
    alignSelf: 'flex-start',
    borderWidth: 2,
    borderColor: '#fff',
    borderRadius: 999,
    paddingVertical: 13,
    paddingHorizontal: 40,
  },
  outlineActive: { backgroundColor: 'rgba(255,255,255,0.18)' },
  outlineText: {
    color: '#fff',
    fontWeight: '700',
    letterSpacing: 2.5,
    fontSize: 15,
  },
  tips: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    padding: 6,
    borderRadius: 16,
  },
  tipsWide: { maxWidth: 330 },
  tipsActive: { backgroundColor: 'rgba(255,255,255,0.1)' },
  tipsCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipsIcon: { fontSize: 28 },
  tipsTextBox: { flex: 1, gap: 6, paddingTop: 4 },
  tipsTitle: { color: '#fff', fontSize: 20, fontWeight: '700', ...shadow },
  small: {
    color: 'rgba(255,255,255,0.92)',
    fontSize: 14,
    lineHeight: 21,
    ...shadow,
  },
  about: { marginTop: 30, maxWidth: 440, gap: 8 },
  aboutWide: { marginTop: 'auto', paddingTop: 50 },
  aboutTitle: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 2,
    ...shadow,
  },
  readMore: { color: '#fff', fontWeight: '800', letterSpacing: 1 },
  credit: { position: 'absolute', right: 10, bottom: 6 },
});
