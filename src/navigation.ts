import { Platform } from 'react-native';

/**
 * The website's pages. Each has its own address (e.g. /trips), so links, bookmarks, refresh and the browser's
 * Back button all work. Phone apps just switch pages.
 */
export type Page = 'plan' | 'login' | 'trips' | 'packing' | 'money' | 'admin' | 'adminUsers' | 'adminReport';

/** Parts of the ☰ menu that open and close inside it (they used to be pages). */
export type MenuSection = 'profile' | 'settings';

/** Pages that only make sense when logged in; logged-out visitors are sent to the login page first. */
export const LOGIN_REQUIRED: ReadonlySet<Page> = new Set(['trips', 'admin', 'adminUsers', 'adminReport']);

/** The owner's admin pages: they have their own tabs instead of the traveller's. */
export const ADMIN_PAGES: ReadonlySet<Page> = new Set(['admin', 'adminUsers', 'adminReport']);

const PATHS: Record<Page, string> = {
  plan: '/',
  login: '/login',
  trips: '/trips',
  packing: '/packing',
  money: '/money',
  admin: '/admin',
  adminUsers: '/admin/users',
  adminReport: '/admin/report',
};

const TITLES: Record<Page, string> = {
  plan: 'TripMate',
  login: 'Log in · TripMate',
  trips: 'My trips · TripMate',
  packing: 'Packing list · TripMate',
  money: 'Money converter · TripMate',
  admin: 'Admin · TripMate',
  adminUsers: 'Users · Admin · TripMate',
  adminReport: 'Report · Admin · TripMate',
};

export const onWeb = Platform.OS === 'web' && typeof window !== 'undefined';

/** The page for an address; unknown addresses show the planner. */
export function pageFromAddress(): Page {
  if (!onWeb) return 'plan';
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  return (Object.keys(PATHS) as Page[]).find((page) => PATHS[page] === path) ?? 'plan';
}

/** Old /profile and /settings addresses (bookmarks, links) open the menu at that part instead. */
export function menuSectionFromAddress(): MenuSection | null {
  if (!onWeb) return null;
  const path = window.location.pathname.replace(/\/+$/, '');
  return path === '/profile' ? 'profile' : path === '/settings' ? 'settings' : null;
}

/** Adds the page to the browser history (so Back returns to where the user was). */
export function pushAddress(page: Page) {
  if (onWeb && window.location.pathname !== PATHS[page]) {
    window.history.pushState({ tripmate: true }, '', PATHS[page]);
  }
}

/** Swaps the current address without adding history (e.g. leaving the login page once logged in). */
export function replaceAddress(page: Page) {
  if (onWeb && window.location.pathname !== PATHS[page]) {
    window.history.replaceState(null, '', PATHS[page]);
  }
}

/**
 * Steps back in the browser if the previous page was ours, so Back/Forward stay tidy; otherwise (the user opened
 * this address directly) swaps to the fallback page. Returns true if the browser will step back (the page then
 * changes through the 'popstate' event).
 */
export function stepBack(fallback: Page): boolean {
  if (onWeb && window.history.state?.tripmate) {
    window.history.back();
    return true;
  }
  replaceAddress(fallback);
  return false;
}

export function setTabTitle(page: Page) {
  if (onWeb) document.title = TITLES[page];
}
