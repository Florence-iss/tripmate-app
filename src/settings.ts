import AsyncStorage from '@react-native-async-storage/async-storage';

import { MAX_TRAVELLERS, MIN_TRAVELLERS, STYLES, TRANSPORTS } from './components/TripChoices';
import type { TransportMode, TravelStyle } from './types';

/** What the planner starts with. Kept on this device (the browser's storage), not in the backend. */
export type TripDefaults = { travelers: number; style: TravelStyle; transport: TransportMode };

export const TRIPMATE_DEFAULTS: TripDefaults = { travelers: 1, style: 'MIDRANGE', transport: 'TRANSIT' };

const KEY = 'tripmate.settings.tripDefaults';

/** The saved trip defaults; anything missing or broken falls back to TripMate's own. */
export async function loadTripDefaults(): Promise<TripDefaults> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}') as Partial<TripDefaults>;
    const travelers = Number.isInteger(saved.travelers) ? (saved.travelers as number) : TRIPMATE_DEFAULTS.travelers;
    return {
      travelers: Math.min(MAX_TRAVELLERS, Math.max(MIN_TRAVELLERS, travelers)),
      style: STYLES.some((s) => s.value === saved.style) ? (saved.style as TravelStyle) : TRIPMATE_DEFAULTS.style,
      transport: TRANSPORTS.some((t) => t.value === saved.transport)
        ? (saved.transport as TransportMode)
        : TRIPMATE_DEFAULTS.transport,
    };
  } catch {
    return TRIPMATE_DEFAULTS;
  }
}

export async function saveTripDefaults(defaults: TripDefaults) {
  await AsyncStorage.setItem(KEY, JSON.stringify(defaults));
}
