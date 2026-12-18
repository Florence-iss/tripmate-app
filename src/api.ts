import { Platform } from 'react-native';

import { supabase } from './supabase';
import type {
  AdminSummary,
  AdminTrends,
  AdminUsers,
  AiAllowance,
  ApiError,
  HomeFood,
  MoneyRates,
  PackingList,
  PackingRequest,
  PlanRequest,
  SavedTripFull,
  SavedTripSummary,
  TripPlan,
} from './types';

// EXPO_PUBLIC_API_URL picks the backend: your Mac's Wi-Fi IP for local testing (.env.local), or the online
// address (set for test builds in eas.json). The Android emulator reaches the Mac via 10.0.2.2.
const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === 'android' ? 'http://10.0.2.2:8080' : 'http://localhost:8080');

let awake = false;
let waking: Promise<boolean> | null = null;

/** True once the server has answered since the page opened (it can still have fallen asleep since). */
export const isServerAwake = () => awake;

/**
 * Wakes the online server. The free server sleeps after 15 minutes without visitors and needs about a minute to
 * start, so the website calls this as soon as it opens: the server starts while the user fills in the form.
 * Resolves true once it answers (GET /health: free, no AI, no Google).
 */
export function wakeServer(): Promise<boolean> {
  if (!waking) {
    waking = (async () => {
      for (let tries = 0; tries < 4; tries++) {
        try {
          const response = await fetch(`${API_URL}/health`, { cache: 'no-store' });
          if (response.ok) {
            awake = true;
            return true;
          }
        } catch {
          // still starting, or offline: try again shortly
        }
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
      return false;
    })();
    // Next call asks again (a later call may find it asleep again, or awake after a failed try)
    waking.finally(() => {
      waking = null;
    });
  }
  return waking;
}

/** Plans a trip. Logged-in users send their login ticket, which lets the backend make a real AI plan. */
export const createPlan = (request: PlanRequest) => postOpen<TripPlan>('/plan', request);

/** Makes a packing list. Logged-in users send their login ticket, so a new city's list can be made by AI. */
export const createPackingList = (request: PackingRequest) => postOpen<PackingList>('/packing', request);

/** A fresh photo link for a place in a plan. Each one is a paid Google call, so only ask when the user taps. */
export async function getPhoto(placeId: string): Promise<{ photoUrl: string; photoCredit: string | null }> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/photos/${encodeURIComponent(placeId)}`);
  } catch {
    throw new Error('Photo not available right now.');
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null;
    throw new Error(body?.error ?? 'Photo not available right now.');
  }
  return (await response.json()) as { photoUrl: string; photoCredit: string | null };
}

/** POSTs to an endpoint that's open to everyone, sending the login ticket too if the user is logged in. */
async function postOpen<T>(path: string, request: unknown): Promise<T> {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
      body: JSON.stringify(request),
    });
  } catch {
    throw new Error(
      `Can't reach the TripMate server. If it has been idle it may be waking up (up to a minute); please try again.`,
    );
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null;
    const details = body?.details?.length ? `\n• ${body.details.join('\n• ')}` : '';
    throw new Error(`${body?.error ?? `Server error (${response.status})`}${details}`);
  }
  return (await response.json()) as T;
}

/** Today's exchange rates for the money converter. Free: the backend reuses its cached daily rates. */
export async function getRates(): Promise<MoneyRates> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/rates`);
  } catch {
    throw new Error(
      `Can't reach the TripMate server. If it has been idle it may be waking up (up to a minute); please try again.`,
    );
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null;
    throw new Error(body?.error ?? 'Exchange rates aren’t available right now. Please try again in a few minutes.');
  }
  return (await response.json()) as MoneyRates;
}

export type CitySuggestion = { city: string; country: string; region: string | null };

/** Cities that start with what the user has typed, biggest first. Empty if the server can't be reached. */
export async function suggestCities(text: string, signal?: AbortSignal): Promise<CitySuggestion[]> {
  try {
    const response = await fetch(`${API_URL}/cities?q=${encodeURIComponent(text)}`, { signal });
    return response.ok ? ((await response.json()) as CitySuggestion[]) : [];
  } catch {
    return []; // offline, server asleep, or a newer search replaced this one
  }
}

export type PlaceSuggestion = { name: string; address: string };

/**
 * Hotels, areas and places in the trip's city whose name matches what the user has typed (Google, through our
 * backend, which caps it per day). Empty if there's no match, the daily cap is reached or the server can't be reached.
 */
export async function suggestPlaces(
  text: string,
  city: string,
  country: string,
  signal?: AbortSignal,
): Promise<PlaceSuggestion[]> {
  const query = `q=${encodeURIComponent(text)}&city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}`;
  try {
    const response = await fetch(`${API_URL}/places/suggest?${query}`, { signal });
    return response.ok ? ((await response.json()) as PlaceSuggestion[]) : [];
  } catch {
    return []; // offline, server asleep, or a newer search replaced this one
  }
}

/**
 * Restaurants serving the traveller's home food (e.g. Myanmar) in the trip's city. Free for the app: the backend
 * keeps each list for 30 days and caps new Google searches per day.
 */
export async function findHomeFood(cuisine: string, city: string, country: string): Promise<HomeFood> {
  const query = `cuisine=${encodeURIComponent(cuisine)}&city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}`;
  let response: Response;
  try {
    response = await fetch(`${API_URL}/food/home?${query}`);
  } catch {
    throw new Error(`Can't reach the TripMate server right now.`);
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null;
    throw new Error(body?.details?.[0] ?? body?.error ?? 'Restaurant search failed.');
  }
  return (await response.json()) as HomeFood;
}

/** Calls the backend with the user's Supabase login ticket. */
async function authed<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  if (!session) {
    throw new Error('Please log in first.');
  }
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`, ...init.headers },
    });
  } catch {
    throw new Error(`Can't reach the TripMate server at ${API_URL}. Is the backend running?`);
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiError | null;
    const details = body?.details?.length ? `\n• ${body.details.join('\n• ')}` : '';
    throw new Error(`${body?.error ?? `Server error (${response.status})`}${details}`);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const saveTrip = (plan: TripPlan) =>
  authed<SavedTripSummary>('/trips', { method: 'POST', body: JSON.stringify(plan) });
/** Replaces a saved trip's plan (e.g. after adding a stop). */
export const updateTrip = (id: number, plan: TripPlan) =>
  authed<SavedTripSummary>(`/trips/${id}`, { method: 'PUT', body: JSON.stringify(plan) });
export const listTrips = () => authed<SavedTripSummary[]>('/trips');
/** Adds a place to a day; the backend checks it on Google, fits it into the route and works out the day again. */
export const addStop = (plan: TripPlan, dayNumber: number, name: string) =>
  authed<TripPlan>('/plan/stops', { method: 'POST', body: JSON.stringify({ plan, dayNumber, name }) });
/** Removes a stop the traveller added. */
export const removeStop = (plan: TripPlan, dayNumber: number, order: number) =>
  authed<TripPlan>('/plan/stops/remove', { method: 'POST', body: JSON.stringify({ plan, dayNumber, order }) });
export const getTrip = (id: number) => authed<SavedTripFull>(`/trips/${id}`);
export const deleteTrip = (id: number) => authed<void>(`/trips/${id}`, { method: 'DELETE' });
/** Deletes the account for good: saved trips and the login. */
export const deleteAccount = () => authed<void>('/account', { method: 'DELETE' });

/**
 * Whether this login may open the admin page (the backend checks ADMIN_EMAILS): true or false when the server
 * said so, null when it couldn't be asked (asleep, restarting, offline), so the app can try again.
 */
export async function checkAdmin(): Promise<boolean | null> {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  if (!session) return false;
  try {
    const response = await fetch(`${API_URL}/admin/check`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (response.ok) return true;
    return response.status === 401 || response.status === 403 ? false : null;
  } catch {
    return null;
  }
}
/** "I'd like more AI plans" at the daily limit: counted once a day per person for the admin page. */
/** How many AI plans and new AI packing lists this login has left, and when the next one is ready. Free. */
export const getAiAllowance = () => authed<AiAllowance>('/account/ai-allowance');
export const askForMorePlans = () => authed<void>('/account/more-plans', { method: 'POST' });
/** Sign-ups, use, estimated spending and today's limits, for the owner only. */
export const getAdminSummary = () => authed<AdminSummary>('/admin/summary');
/** Everyone who signed up and what they used, for the owner only. */
export const getAdminUsers = () => authed<AdminUsers>('/admin/users');
/** Day-by-day use over the last 7, 30 or 90 days, for the owner only. */
export const getAdminReport = (days: number) => authed<AdminTrends>(`/admin/report?days=${days}`);
