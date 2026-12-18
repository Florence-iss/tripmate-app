import { useEffect, useRef, useState, type ComponentRef } from 'react';
import type { Session } from '@supabase/supabase-js';
import { StatusBar } from 'expo-status-bar';
import {
  ActivityIndicator,
  BackHandler,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { addStop, checkAdmin, createPlan, removeStop, saveTrip, updateTrip, wakeServer } from './src/api';
import { AdminPage } from './src/components/AdminPage';
import { AllowanceLine, readyWhen, useAllowance } from './src/components/Allowance';
import { AdminReportPage } from './src/components/AdminReportPage';
import { AdminUsersPage } from './src/components/AdminUsersPage';
import { AccountNotice } from './src/components/Account';
import { CityField } from './src/components/CityField';
import { Hero } from './src/components/Hero';
import { PackingHero } from './src/components/PackingHero';
import { Appear, SkyBand } from './src/components/Look';
import { LoginPage } from './src/components/LoginPage';
import { ADMIN_TABS, MENU_CLOSED, TabBar, TopBar, type MenuState } from './src/components/Menu';
import { PlanningStatus } from './src/components/PlanningStatus';
import { StayField } from './src/components/PlaceField';
import { MoneyPage } from './src/components/MoneyPage';
import { isLimitNotice, MorePlansAsk } from './src/components/MorePlans';
import { PackingPage } from './src/components/PackingPage';
import { TripsPage } from './src/components/TripsPage';
import { PlanDays } from './src/components/PlanDays';
import { MustTryFood, ThingsToBring } from './src/components/PlanExtras';
import { Choice, STYLES, TRANSPORTS, TravellersStepper } from './src/components/TripChoices';
import { type FamousPlace } from './src/places';
import { loadHomeFood, loadTripDefaults, saveHomeFood, type TripDefaults } from './src/settings';
import { FoodFromHome } from './src/components/HomeFood';
import { WebDateInput } from './src/components/WebDateInput';
import {
  ADMIN_PAGES,
  LOGIN_REQUIRED,
  menuSectionFromAddress,
  onWeb,
  pageFromAddress,
  pushAddress,
  replaceAddress,
  setTabTitle,
  stepBack,
  type Page,
} from './src/navigation';
import { clearAddress, emailLink, supabase } from './src/supabase';
import type { Money, TransportMode, TravelStyle, TripPlan } from './src/types';
import { colors } from './src/theme';

function daysFromToday(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function toYMD(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseLocalDate(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function startPage(): Page {
  if (emailLink?.kind === 'error') return 'login'; // a broken email link: explain it on the login page
  return pageFromAddress();
}

export default function App() {
  const [country, setCountry] = useState('Japan');
  const [city, setCity] = useState('Kyoto');
  const [startDate, setStartDate] = useState(() => daysFromToday(7));
  const [endDate, setEndDate] = useState(() => daysFromToday(9));
  const [travelers, setTravelers] = useState(1);
  const [style, setStyle] = useState<TravelStyle>('MIDRANGE');
  const [transport, setTransport] = useState<TransportMode>('TRANSIT');
  const [stayAt, setStayAt] = useState('');
  const [plan, setPlan] = useState<TripPlan | null>(null);
  // A new plan (or opened trip) gets a new number, so its cards slide in; editing a plan keeps it (same day tab)
  const [planVersion, setPlanVersion] = useState(0);
  const [savedTripId, setSavedTripId] = useState<number | null>(null); // the plan is this saved trip
  const [homeFood, setHomeFood] = useState(''); // e.g. "Myanmar" (Settings), '' = not chosen
  // The plan before the last removed stop, so the traveller can put it back
  const [undo, setUndo] = useState<{ plan: TripPlan; dayNumber: number; label: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!supabase); // false until we know whether the user is logged in
  const [adminId, setAdminId] = useState<string | null>(null); // the login the backend said is the owner's
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [page, setPage] = useState<Page>(startPage);
  const [packingVisit, setPackingVisit] = useState(0); // a new visit to the packing page starts fresh
  const [packingNow, setPackingNow] = useState(false); // opened from a plan: make the list straight away
  const [moneyVisit, setMoneyVisit] = useState(0); // a new visit to the converter starts with the trip's currency
  // The ☰ menu; old /profile and /settings links open it at that part, over the planner
  const [menu, setMenu] = useState<MenuState>(() => {
    const section = menuSectionFromAddress();
    return section ? { open: true, section } : MENU_CLOSED;
  });
  useEffect(() => {
    if (menuSectionFromAddress()) replaceAddress('plan');
  }, []);

  /** Puts the user's trip defaults (Settings) into the planner. */
  function applyDefaults(defaults: TripDefaults) {
    setTravelers(defaults.travelers);
    setStyle(defaults.style);
    setTransport(defaults.transport);
  }

  useEffect(() => {
    loadTripDefaults().then(applyDefaults);
    loadHomeFood().then(setHomeFood);
  }, []);

  function changeHomeFood(cuisine: string) {
    setHomeFood(cuisine);
    saveHomeFood(cuisine).catch(() => undefined);
  }

  /** A fresh plan, or a saved trip (id) opened from My trips. */
  function showPlan(next: TripPlan | null, id: number | null = null) {
    setUndo(null);
    setPlan(next);
    setSavedTripId(id);
    setPlanVersion((v) => v + 1);
  }

  /** A stop was added or removed: show the changed plan, and keep a saved trip up to date. */
  async function changePlan(next: TripPlan, undoAfter: typeof undo = null) {
    setPlan(next);
    setUndo(undoAfter);
    if (savedTripId === null) return;
    try {
      await updateTrip(savedTripId, next);
      setSaveMessage('Change saved to My trips ✓');
    } catch (e) {
      setSaveMessage(`Couldn’t save the change to My trips: ${e instanceof Error ? e.message : 'please try again'}`);
    }
  }

  // Wake the online server now, so it's ready by the time the user presses Plan; while the page is open and
  // on screen, say hello every 10 minutes so it doesn't fall asleep (it sleeps after 15 quiet minutes)
  useEffect(() => {
    wakeServer();
    const timer = setInterval(() => {
      if (!onWeb || document.visibilityState === 'visible') wakeServer();
    }, 10 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const resultsY = useRef(0); // where the plan results start, inside the page content
  const contentY = useRef(0); // where the page content starts (below the home page's photo)
  const plannerY = useRef(0); // where the planner starts, inside the page content
  // Where the packing page, its form and its tips card are (for the photo's buttons)
  const packingY = useRef(0);
  const packingFormY = useRef(0);
  const packingTipsY = useRef(0);
  const pageRef = useRef(page); // the login callbacks below need the current page
  useEffect(() => {
    pageRef.current = page;
    setTabTitle(page);
  }, [page]);

  /** Opens the packing list for a planned trip, already filled in and made. */
  function openPacking(trip: TripPlan) {
    setCountry(trip.country);
    setCity(trip.city);
    setStartDate(trip.startDate);
    setEndDate(trip.endDate);
    navigate('packing', true);
  }

  /** Opens a page from the menu or a link; the browser's Back button returns to the previous one. */
  function navigate(target: Page, makePackingList = false) {
    if (target === 'packing') {
      setPackingNow(makePackingList);
      setPackingVisit((n) => n + 1);
    }
    if (target === 'money') setMoneyVisit((n) => n + 1);
    pushAddress(target);
    setPage(target);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  /** "Back to trip planner": step back in the browser if we came from a TripMate page, else go to the planner. */
  function goBack() {
    if (!stepBack('plan')) setPage('plan');
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  useEffect(() => {
    if (!supabase) return;
    // Once logged in there's nothing to do on the login page: go back to where the user was (trip details are kept).
    // Pages that needed a login (e.g. /trips) simply show themselves once the session arrives.
    const leaveLoginPage = () => {
      if (pageRef.current !== 'login') return;
      if (!stepBack('plan')) setPage('plan');
    };
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
      clearAddress(); // an email link's login details are used by now; don't leave them in the address bar
      if (data.session) leaveLoginPage();
    });
    const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      if (newSession) leaveLoginPage();
      // After logging out (or deleting the account) on My trips, go to the planner
      if (event === 'SIGNED_OUT' && LOGIN_REQUIRED.has(pageRef.current)) {
        stepBack('plan');
        setPage('plan');
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Ask the backend whether this login is the owner's (only then is the Admin link shown). If the server can't
  // answer (asleep, restarting after a deploy), ask again every 10 s a few times, and again when the menu opens.
  const userId = session?.user.id ?? null;
  const isAdmin = userId !== null && adminId === userId;
  const [adminAnswered, setAdminAnswered] = useState<string | null>(null); // the login the server gave an answer for
  const [adminAsk, setAdminAsk] = useState(0);
  // AI plans left for this login (asked again after each plan)
  const [allowanceCheck, setAllowanceCheck] = useState(0);
  const allowance = useAllowance(userId, allowanceCheck);
  useEffect(() => {
    if (!userId) return;
    let current = true;
    let tries = 0;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const ask = () =>
      checkAdmin().then((admin) => {
        if (!current) return;
        if (admin === null) {
          tries += 1;
          if (tries < 6) retry = setTimeout(ask, 10_000);
          return;
        }
        setAdminId(admin ? userId : null);
        setAdminAnswered(userId);
      });
    ask();
    return () => {
      current = false;
      clearTimeout(retry);
    };
  }, [userId, adminAsk]);
  /** Opens or closes the ☰ menu; opening it asks about the Admin link again if the server hasn't answered yet. */
  const changeMenu = (next: MenuState) => {
    setMenu(next);
    if (next.open && userId && adminAnswered !== userId) setAdminAsk((n) => n + 1);
  };

  // The browser's Back / Forward buttons move between pages
  useEffect(() => {
    if (!onWeb) return;
    const onAddressChange = () => setPage(pageFromAddress());
    window.addEventListener('popstate', onAddressChange);
    return () => window.removeEventListener('popstate', onAddressChange);
  }, []);

  // Android's Back button returns to the planner instead of closing the app
  useEffect(() => {
    if (page === 'plan' || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setPage('plan');
      return true;
    });
    return () => sub.remove();
  }, [page]);

  useEffect(() => {
    if (plan) {
      setTimeout(() => {
        scrollRef.current?.scrollTo({ y: contentY.current + resultsY.current - 16, animated: true });
      }, 150);
    }
  }, [plan]);

  async function onSaveTrip() {
    if (!plan) return;
    setSaveMessage(null);
    try {
      const saved = await saveTrip(plan);
      setSavedTripId(saved.id); // later changes update this trip instead of saving a second one
      setSaveMessage('Saved to My trips ✓');
    } catch (e) {
      setSaveMessage(e instanceof Error ? e.message : 'Could not save this trip');
    }
  }

  async function onPlanTrip() {
    setLoading(true);
    setError(null);
    setSaveMessage(null);
    try {
      showPlan(
        await createPlan({
          country: country.trim(),
          city: city.trim(),
          startDate,
          endDate,
          travelers,
          style,
          transport,
          stayAt: stayAt.trim() || undefined,
        }),
      );
    } catch (e) {
      showPlan(null);
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setLoading(false);
      setAllowanceCheck((n) => n + 1);
    }
  }

  // Which page to draw. Logged-in users never see the login page; pages that need a login show it first
  // (keeping their address, e.g. /trips), and appear by themselves once the user has logged in.
  const shown: Page | 'loading' =
    page === 'login'
      ? session
        ? 'plan'
        : 'login'
      : LOGIN_REQUIRED.has(page) && !session
        ? authReady
          ? 'login'
          : 'loading'
        : page;

  /** The TripMate title, ☰ menu and tabs; drawn over the photo on the home page. */
  const header = (onPhoto: boolean) => (
    <>
      <TopBar
        page={shown === 'loading' ? page : shown}
        session={session}
        menu={menu}
        onMenu={changeMenu}
        onNavigate={navigate}
        onLogOut={() => supabase?.auth.signOut()}
        onDefaultsChange={applyDefaults}
        homeFood={homeFood}
        onHomeFoodChange={changeHomeFood}
        onPhoto={onPhoto}
        isAdmin={isAdmin}
      />
      <TabBar
        page={shown === 'loading' ? page : shown}
        onNavigate={navigate}
        onPhoto={onPhoto}
        tabs={ADMIN_PAGES.has(shown === 'loading' ? page : shown) ? ADMIN_TABS : undefined}
      />
    </>
  );

  function scrollToPlanner() {
    scrollRef.current?.scrollTo({ y: contentY.current + plannerY.current - 12, animated: true });
  }

  /** A famous place card was tapped: fill in the planner with it and scroll there. */
  function pickPlace(place: FamousPlace) {
    setCity(place.city);
    setCountry(place.country);
    scrollToPlanner();
  }

  function scrollInPacking(y: number) {
    scrollRef.current?.scrollTo({ y: contentY.current + packingY.current + y - 12, animated: true });
  }

  /** A city was searched at the top of the packing page: fill in the form and scroll down to it. */
  function pickPackingCity(pick: { city: string; country: string | null }) {
    setCity(pick.city);
    if (pick.country) setCountry(pick.country);
    scrollInPacking(packingFormY.current);
  }

  /** City, country and dates: shared by the planner and the packing list, so both are about the same trip. */
  const whereAndWhen = (
    <>
      <CityField
        city={city}
        onChangeCity={setCity}
        onPick={(pick) => {
          setCity(pick.city);
          setCountry(pick.country);
        }}
      />
      <Field label="Country" value={country} onChangeText={setCountry} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <DateField label="Start date" value={startDate} onChange={setStartDate} minimumDate={new Date()} />
        </View>
        <View style={styles.flex}>
          <DateField
            label="End date"
            value={endDate}
            onChange={setEndDate}
            minimumDate={parseLocalDate(startDate)}
          />
        </View>
      </View>
    </>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* The home page opens with a big photo and famous places; other pages with the sunset sky band */}
          {shown === 'plan' ? (
            <Hero header={header(true)} onStart={scrollToPlanner} onPick={pickPlace} />
          ) : shown === 'packing' ? (
            <PackingHero
              header={header(true)}
              city={city}
              country={country}
              onPickCity={pickPackingCity}
              onStart={() => scrollInPacking(packingFormY.current)}
              onTips={() => scrollInPacking(packingTipsY.current)}
            />
          ) : shown === 'money' ? (
            <MoneyPage key={moneyVisit} currency={plan?.localCurrency ?? null} header={header(true)} />
          ) : shown === 'trips' ? (
            <TripsPage
              header={header(true)}
              onOpen={(saved, id) => {
                showPlan(saved, id);
                setSaveMessage(null);
                navigate('plan');
              }}
              onPlanNew={() => {
                navigate('plan');
                setTimeout(scrollToPlanner, 400); // once the planner has been drawn
              }}
            />
          ) : (
            <SkyBand />
          )}
          <View style={styles.content} onLayout={(e) => { contentY.current = e.nativeEvent.layout.y; }}>
          {/* Pages without a photo at the top get the plain title, menu and tabs (Money is all on its photo) */}
          {!['plan', 'trips', 'packing', 'money'].includes(shown) ? header(false) : null}

          {shown === 'loading' ? <ActivityIndicator style={styles.pageLoading} /> : null}

          {shown === 'login' ? <LoginPage onBack={goBack} /> : null}

          {shown === 'admin' ? <AdminPage /> : null}
          {shown === 'adminUsers' ? <AdminUsersPage /> : null}
          {shown === 'adminReport' ? <AdminReportPage /> : null}

          {shown === 'packing' ? (
            <View onLayout={(e) => { packingY.current = e.nativeEvent.layout.y; }}>
            <PackingPage
              key={packingVisit}
              trip={{ country, city, startDate, endDate }}
              loggedIn={session !== null}
              startNow={packingNow}
              onLogin={() => navigate('login')}
              onFormY={(y) => { packingFormY.current = y; }}
              onTipsY={(y) => { packingTipsY.current = y; }}
            >
              {whereAndWhen}
            </PackingPage>
            </View>
          ) : null}

          {shown === 'plan' ? (
            <>
              <Text style={styles.subtitle} onLayout={(e) => { plannerY.current = e.nativeEvent.layout.y; }}>
                Where and when are you going?
              </Text>
              <AccountNotice session={session} onLogin={() => navigate('login')} />

              {whereAndWhen}

              <TravellersStepper value={travelers} onChange={setTravelers} />

              <StayField value={stayAt} onChange={setStayAt} city={city} country={country} />

              <Choice label="Style" options={STYLES} value={style} onChange={setStyle} />
              <Choice label="Getting around" options={TRANSPORTS} value={transport} onChange={setTransport} />

              <Pressable
                style={({ pressed }) => [styles.button, (pressed || loading) && styles.buttonPressed]}
                onPress={onPlanTrip}
                accessibilityRole="button"
                disabled={loading}
              >
                {loading ? (
                  <View style={styles.buttonBusy}>
                    <ActivityIndicator color="#fff" />
                    <Text style={styles.buttonText}>Planning…</Text>
                  </View>
                ) : (
                  <Text style={styles.buttonText}>Plan my trip</Text>
                )}
              </Pressable>
              {loading ? (
                <PlanningStatus aiPlan={session !== null} />
              ) : (
                <AllowanceLine allowance={allowance?.plans} one="AI plan" many="AI plans" />
              )}

              <View onLayout={(e) => { resultsY.current = e.nativeEvent.layout.y; }}>
                {error && <Text style={styles.error}>{error}</Text>}

                {plan && session && savedTripId !== null ? (
                  <Text style={styles.saveMessage}>📌 This trip is in My trips; changes are saved there.</Text>
                ) : plan && session ? (
                  <Pressable style={styles.saveButton} onPress={onSaveTrip} accessibilityRole="button">
                    <Text style={styles.saveButtonText}>Save this trip</Text>
                  </Pressable>
                ) : plan && !session ? (
                  <Pressable onPress={() => navigate('login')} accessibilityRole="link">
                    <Text style={styles.loginNudge}>Log in to save this trip</Text>
                  </Pressable>
                ) : null}

                {saveMessage ? <Text style={styles.saveMessage}>{saveMessage}</Text> : null}
                {plan ? (
                  <Pressable onPress={() => openPacking(plan)} accessibilityRole="link">
                    <Text style={styles.loginNudge}>🎒 Make a packing list for this trip</Text>
                  </Pressable>
                ) : null}
                {plan && plan.localCurrency !== 'SGD' ? (
                  <Pressable onPress={() => navigate('money')} accessibilityRole="link">
                    <Text style={styles.loginNudge}>💱 Convert {plan.localCurrency} to S$</Text>
                  </Pressable>
                ) : null}
                {plan && (
                  // A new plan gets a new key, so its cards slide in again
                  <PlanView
                    key={planVersion}
                    plan={plan}
                    nextAiPlanAt={allowance?.plans.left === 0 ? allowance.plans.availableAt : null}
                    onPackingList={() => openPacking(plan)}
                    onAddStop={
                      session
                        ? async (dayNumber, name) => changePlan(await addStop(plan, dayNumber, name))
                        : undefined
                    }
                    onRemoveStop={
                      session
                        ? async (dayNumber, order) => {
                            const name = plan.days.find((d) => d.dayNumber === dayNumber)?.stops
                              .find((s) => s.order === order)?.name;
                            const next = await removeStop(plan, dayNumber, order);
                            await changePlan(next, { plan, dayNumber, label: `Removed ${name ?? 'the place'}` });
                          }
                        : undefined
                    }
                    undo={undo ? { dayNumber: undo.dayNumber, label: undo.label, onUndo: () => changePlan(undo.plan) } : null}
                    onLogin={() => navigate('login')}
                    homeFood={homeFood}
                    onHomeFoodChange={changeHomeFood}
                  />
                )}
              </View>
            </>
          ) : null}
          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Field(props: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        style={styles.input}
        value={props.value}
        onChangeText={props.onChangeText}
        placeholder={props.placeholder}
        placeholderTextColor="#AAA"
        autoCorrect={false}
      />
    </View>
  );
}

function DateField(props: {
  label: string;
  value: string;
  onChange: (ymd: string) => void;
  minimumDate?: Date;
}) {
  const [show, setShow] = useState(false);
  const date = parseLocalDate(props.value);

  const displayDate = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  function handleChange(_: unknown, selected?: Date) {
    if (Platform.OS !== 'ios') setShow(false);
    if (selected) props.onChange(toYMD(selected));
  }

  if (Platform.OS === 'web') {
    return (
      <View style={styles.field}>
        <Text style={styles.label}>{props.label}</Text>
        <WebDateInput
          value={props.value}
          min={props.minimumDate ? toYMD(props.minimumDate) : undefined}
          onChange={props.onChange}
        />
      </View>
    );
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <Pressable style={[styles.input, styles.dateInput]} onPress={() => setShow(true)}>
        <Text style={styles.dateText}>{displayDate}</Text>
        <Text style={styles.dateChevron}>▾</Text>
      </Pressable>

      {show && Platform.OS === 'ios' && (
        <Modal transparent animationType="slide">
          <View style={styles.pickerOverlay}>
            <View style={styles.pickerSheet}>
              <Pressable onPress={() => setShow(false)} style={styles.pickerDone}>
                <Text style={styles.pickerDoneText}>Done</Text>
              </Pressable>
              <DateTimePicker
                value={date}
                mode="date"
                display="spinner"
                minimumDate={props.minimumDate}
                onChange={handleChange}
              />
            </View>
          </View>
        </Modal>
      )}

      {show && Platform.OS !== 'ios' && (
        <DateTimePicker
          value={date}
          mode="date"
          display="default"
          minimumDate={props.minimumDate}
          onChange={handleChange}
        />
      )}
    </View>
  );
}

function PlanView(props: {
  plan: TripPlan;
  /** When the login's next AI plan is ready, if it has none left (shown with the "used up" notice). */
  nextAiPlanAt: string | null;
  onPackingList: () => void;
  onAddStop?: (dayNumber: number, name: string) => Promise<void>;
  onRemoveStop?: (dayNumber: number, order: number) => Promise<void>;
  onLogin: () => void;
  undo: { dayNumber: number; label: string; onUndo: () => void } | null;
  homeFood: string;
  onHomeFoodChange: (cuisine: string) => void;
}) {
  const { plan, onPackingList } = props;
  const money = (m: Money) =>
    `${m.local.toLocaleString()} ${plan.localCurrency}${m.sgd === null ? '' : ` (S$${m.sgd.toFixed(2)})`}`;
  const sgdOrLocal = (m: Money) =>
    m.sgd === null ? `${m.local.toLocaleString()} ${plan.localCurrency}` : `S$${Math.round(m.sgd).toLocaleString()}`;
  const cost = plan.tripCost;

  return (
    <View>
      <Text style={styles.heading}>
        {plan.city}, {plan.country} · {plan.days.length} {plan.days.length === 1 ? 'day' : 'days'}
      </Text>
      {plan.notice ? (
        <Text style={styles.notice}>
          {plan.notice}
          {isLimitNotice(plan.notice) && props.nextAiPlanAt
            ? ` Your next AI plan will be ready ${readyWhen(props.nextAiPlanAt)}.`
            : ''}
        </Text>
      ) : null}
      {isLimitNotice(plan.notice) ? <MorePlansAsk key={plan.city + plan.startDate} /> : null}
      {plan.stay ? (
        plan.stay.found ? (
          <Text style={styles.stayLine}>🏨 Staying at {plan.stay.name} · daily trips to and from it are included</Text>
        ) : (
          <Text style={styles.stayWarning}>
            Couldn’t find “{plan.stay.requested}”, so trips to and from it aren’t counted. Try the full hotel name.
          </Text>
        )
      ) : null}

      {cost ? (
        <Appear>
          <View style={styles.costCard}>
            <Text style={styles.costLabel}>Trip total, roughly</Text>
            <Text style={styles.costTotal}>
              {cost.total.local.toLocaleString()} {plan.localCurrency}
              {cost.total.sgd !== null ? <Text style={styles.costSgd}>  ≈ S${cost.total.sgd.toFixed(2)}</Text> : null}
            </Text>
            <Text style={styles.costLine}>
              {plan.travelers > 1
                ? `For ${plan.travelers} travellers · about ${sgdOrLocal(cost.perPerson)} each`
                : `For 1 traveller · ${plan.days.length} ${plan.days.length === 1 ? 'day' : 'days'}`}
            </Text>
            <Text style={styles.costLine}>
              Entry {money(cost.entry)} · Food {money(cost.food)} · Transport {money(cost.transport)}
            </Text>
            <Text style={styles.costNote}>Not included: flights, hotel and shopping.</Text>
          </View>
        </Appear>
      ) : null}

      <PlanDays
        plan={plan}
        money={money}
        onAddStop={props.onAddStop}
        onRemoveStop={props.onRemoveStop}
        onLogin={props.onLogin}
        undo={props.undo}
      />

      {cost ? (
        <Text style={styles.costRepeat}>
          Whole trip: {money(cost.total)}
          {plan.travelers > 1 ? ` · about ${sgdOrLocal(cost.perPerson)} each` : ''} · not counting flights, hotel and
          shopping
        </Text>
      ) : null}

      <Appear order={2}>
        <ThingsToBring plan={plan} onPackingList={onPackingList} />
      </Appear>

      <Appear order={3}>
        <MustTryFood plan={plan} />
        <FoodFromHome plan={plan} cuisine={props.homeFood} onChangeCuisine={props.onHomeFoodChange} />
      </Appear>

      {plan.transport === 'SELF_DRIVE' && plan.carRental.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Car rental</Text>
          {plan.carRental.map((car) => (
            <Text key={car.type}>
              • {car.type}: {money(car.pricePerDay)} per day
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  scroll: { flexGrow: 1 },
  // maxWidth keeps the page phone-shaped on wide computer screens (web); phones are narrower, so no change there
  content: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 640, alignSelf: 'center' },
  subtitle: { fontSize: 20, fontWeight: '600', color: '#0B3B5B', marginBottom: 12 },
  pageLoading: { marginTop: 32 },
  backLink: { alignSelf: 'flex-start', marginBottom: 8 },
  backLinkText: { color: colors.link, fontWeight: '600', fontSize: 14 },
  row: { flexDirection: 'row', gap: 12 },
  flex: { flex: 1 },
  field: { marginBottom: 12 },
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
  dateInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateText: { fontSize: 16, color: '#000' },
  dateChevron: { fontSize: 14, color: '#888' },
  pickerOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  pickerSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 24,
  },
  pickerDone: {
    alignItems: 'flex-end',
    padding: 16,
  },
  pickerDoneText: { fontSize: 17, color: colors.accent, fontWeight: '600' },
  button: {
    backgroundColor: colors.button,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 16,
  },
  buttonPressed: { opacity: 0.7 },
  buttonText: { color: colors.buttonText, fontSize: 17, fontWeight: '700' },
  buttonBusy: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  error: { color: '#B00020', backgroundColor: '#FDECEE', padding: 12, borderRadius: 10, marginBottom: 16 },
  heading: { fontSize: 20, fontWeight: '700', marginBottom: 12 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 14, marginBottom: 12, gap: 4 },
  cardTitle: { fontSize: 17, fontWeight: '700' },
  costCard: {
    backgroundColor: colors.menuSelected,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: colors.button,
    gap: 4,
  },
  costLabel: { fontSize: 13, fontWeight: '700', color: colors.menuSelectedText, textTransform: 'uppercase' },
  costTotal: { fontSize: 24, fontWeight: '800', color: '#1A1A1A' },
  costSgd: { fontSize: 18, fontWeight: '700', color: colors.menuSelectedText },
  costLine: { fontSize: 14, color: '#444' },
  costNote: { fontSize: 12, color: '#7A6A60', marginTop: 2 },
  costRepeat: { fontSize: 14, fontWeight: '600', color: '#444', marginBottom: 12, textAlign: 'center' },
  saveButton: {
    borderWidth: 1,
    borderColor: colors.button,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 8,
  },
  saveButtonText: { color: colors.button, fontSize: 16, fontWeight: '700' },
  saveMessage: { color: colors.accent, fontSize: 13, marginBottom: 12 },
  loginNudge: {
    color: colors.link,
    fontWeight: '600',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 12,
  },
  notice: {
    color: colors.infoText,
    backgroundColor: colors.infoBackground,
    fontSize: 13,
    padding: 10,
    borderRadius: 10,
    marginTop: -4,
    marginBottom: 12,
  },
  stayLine: { color: '#333', fontSize: 14, marginTop: -6, marginBottom: 12 },
  stayWarning: {
    color: '#9A5B00',
    backgroundColor: '#FFF4E0',
    fontSize: 13,
    padding: 10,
    borderRadius: 10,
    marginTop: -4,
    marginBottom: 12,
  },
});
