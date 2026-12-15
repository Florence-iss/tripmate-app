// Same shape as the backend's TripPlan (tripmate_backend: model/TripPlan.java).

export type TravelStyle = 'BUDGET' | 'MIDRANGE' | 'COMFORT';
export type TransportMode = 'TRANSIT' | 'TAXI' | 'CAR_WITH_DRIVER' | 'SELF_DRIVE';

export type PlanRequest = {
  country: string;
  city: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  travelers?: number; // 1–12, default 1
  style?: TravelStyle; // default MIDRANGE
  transport?: TransportMode; // default TRANSIT
  stayAt?: string; // hotel name or area; each day starts and ends there
};

// Where the traveller stays; found=false means it couldn't be located (hotel trips not counted)
export type Stay = {
  requested: string;
  found: boolean;
  name: string | null;
  latitude: number | null;
  longitude: number | null;
};

export type Money = { local: number; sgd: number | null }; // sgd is null if no exchange rate was available

export type Stop = {
  order: number;
  name: string;
  arriveAt: string; // HH:mm:ss
  openingHours: string;
  entryFee: Money;
  limits: string[];
  latitude: number | null; // from Google Places; null for the sample plan
  longitude: number | null;
  photoPlaceId?: string | null; // Google place to fetch the photo for (GET /photos/…); null if none
  photoCredit: string | null; // photographer's name, must be shown with the photo
  /** The traveller added it (checked on Google); its entry fee isn't known, so it shows "check" instead of Free. */
  addedByYou?: boolean;
};

export type Day = {
  dayNumber: number;
  date: string;
  weather: { summary: string; minTempC: number; maxTempC: number };
  stops: Stop[];
  // Whole group's cost for the day; transportNote explains it, e.g. "3 taxi rides, about 13 km"
  budget: { entry: Money; food: Money; transport: Money; total: Money; transportNote: string };
};

export type TripPlan = {
  country: string;
  city: string;
  startDate: string;
  endDate: string;
  travelers: number;
  style: TravelStyle;
  transport: TransportMode;
  stay: Stay | null;
  localCurrency: string;
  thingsToBring: string[];
  mustTryFood: { name: string; description: string }[];
  carRental: { type: string; pricePerDay: Money }[];
  days: Day[];
  notice: string | null; // e.g. why this is a free sample plan instead of an AI plan
  /** Every day's budget added up by the backend; null if no day has a budget. Flights, hotel, shopping not included. */
  tripCost?: TripCost | null;
  /** The local unit prices the budgets came from; the app only passes them back, so a changed day can be costed. */
  prices?: unknown;
};

/** Restaurants serving the traveller's home food in the trip's city (Google). note says why the list is empty. */
export type HomeFood = {
  cuisine: string;
  city: string;
  restaurants: {
    name: string;
    address: string;
    rating: number | null;
    ratingCount: number | null;
    latitude: number | null;
    longitude: number | null;
    placeId: string | null;
  }[];
  note: string | null;
};

export type ApiError = { error: string; details?: string[] };

export type SavedTripSummary = {
  id: number;
  country: string;
  city: string;
  startDate: string;
  endDate: string;
  days: number;
  savedAt: string;
};

export type SavedTripFull = { summary: SavedTripSummary; plan: TripPlan };

/** What the backend sends for POST /packing. */
export type PackingItem = { name: string; reason: string };
export type PackingList = {
  country: string;
  city: string;
  month: string;
  days: number;
  /** For this city and month, made by AI (saved per city, so often instant). */
  mustPack: PackingItem[];
  /** From the real weather forecast. */
  weather: PackingItem[];
  /** The same for every trip. */
  essentials: PackingItem[];
  /** Why mustPack is empty, e.g. "Log in to get must-pack items…". */
  mustPackNote: string | null;
  /** Why weather is empty or short, e.g. the forecast doesn't reach the trip yet. */
  weatherNote: string | null;
};
export type PackingRequest = { country: string; city: string; startDate: string; endDate: string };

/** The whole trip's rough cost for the group, and per traveller. */
export type TripCost = { entry: Money; food: Money; transport: Money; total: Money; perPerson: Money };

// Today's exchange rates for the money converter (backend: model/MoneyRates.java)
export type CurrencyRate = {
  code: string; // e.g. JPY
  name: string; // e.g. Japanese Yen
  countries: string[]; // e.g. ["Japan"]
  perSgd: number; // how many of this currency 1 SGD buys
};

export type MoneyRates = {
  updatedAt: string; // ISO time the provider last updated the rates
  source: string;
  sourceUrl: string;
  currencies: CurrencyRate[];
};

/** The owner's admin page (GET /admin/summary). Money is estimated US$; days are UTC. */
/**
 * What a logged-in user has left of one kind of AI work: `left` of `limit` per 24 hours (0 when the whole app's
 * cap is reached), and when the next one frees up (ISO time, null while some are left).
 */
export type Allowance = { limit: number; left: number; availableAt: string | null; appFull: boolean };
export type AiAllowance = { plans: Allowance; packingLists: Allowance };

export type AdminSummary = {
  madeAt: string;
  countingSince: string | null; // first day with Google, cost and failure counts
  users: {
    total: number | null; // null = Supabase couldn't be asked
    newLast7Days: number | null;
    newThisMonth: number | null;
    signedInLast7Days: number | null;
    madeAiPlanLast7Days: number;
    withSavedTrips: number;
    note: string | null;
  };
  activity: { label: string; today: number; last7Days: number; thisMonth: number }[];
  claude: {
    today: { calls: number; usd: number };
    last7Days: { calls: number; usd: number };
    thisMonth: { calls: number; usd: number };
    averagePlanUsd: number | null;
    model: string | null;
  };
  google: {
    label: string;
    googleName: string;
    today: number;
    thisMonth: number;
    freePerMonth: number;
    usdPer1000: number;
    estimatedUsd: number;
    parts: string | null;
  }[];
  limits: { label: string; used: number; limit: number; period: string }[];
};

/** Everyone and what they used (GET /admin/users), most recently active first. */
export type AdminUsers = {
  users: {
    id: string;
    email: string | null; // null when Supabase couldn't be asked
    joined: string | null;
    lastSignIn: string | null;
    lastActive: string | null;
    aiPlansLast24h: number;
    aiPlansThisMonth: number;
    aiPlansTotal: number;
    packingLists: number;
    savedTrips: number;
    estimatedUsd: number | null;
  }[];
  planLimitPerUser: number;
  note: string | null;
};

export type AdminDay = {
  day: string | null; // null for the totals
  aiPlans: number;
  samplePlans: number;
  failedPlans: number;
  packingLists: number;
  tripsSaved: number;
  signups: number | null;
  activeUsers: number;
  claudeUsd: number;
  googleCalls: number;
};

/** Day-by-day use (GET /admin/report?days=). Days are UTC. */
export type AdminTrends = {
  days: number;
  from: string;
  to: string;
  daily: AdminDay[];
  totals: AdminDay;
  plannedPlaces: { name: string; count: number }[];
  savedPlaces: { name: string; count: number }[];
  countingSince: string | null;
};
