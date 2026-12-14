import { useEffect } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';

import { ADMIN_PAGES, onWeb, type MenuSection, type Page } from '../navigation';
import type { TripDefaults } from '../settings';
import { colors } from '../theme';
import { Appear } from './Look';
import { ProfileSection } from './ProfileSection';
import { SettingsSection } from './SettingsSection';

type Item = { page: Page; label: string; icon: string };

/** The main pages, as tabs under the top bar. */
const TABS: Item[] = [
  { page: 'plan', label: 'Plan', icon: '🧭' },
  { page: 'trips', label: 'My trips', icon: '🧳' },
  { page: 'packing', label: 'Packing', icon: '🎒' },
  { page: 'money', label: 'Money', icon: '💱' },
];

/** The admin pages' own tabs, with a way back to the traveller's app. */
export const ADMIN_TABS: Item[] = [
  { page: 'admin', label: 'Overview', icon: '📊' },
  { page: 'adminUsers', label: 'Users', icon: '👥' },
  { page: 'adminReport', label: 'Report', icon: '📈' },
  { page: 'plan', label: 'Back to app', icon: '🏠' },
];

/** Whether the ☰ menu is open, and which of its parts (Profile, Settings) is opened up inside it. */
export type MenuState = { open: boolean; section: MenuSection | null };
export const MENU_CLOSED: MenuState = { open: false, section: null };

/**
 * The bar at the top of every page: "TripMate" (back to the planner) and a ☰ button that opens the menu.
 * The menu slides in on the right and holds the account and Settings. Profile and Settings open and close right
 * inside it (tap again to hide), so you never leave the page you're on. Logging in is its own page (a form).
 * The main pages are tabs (`TabBar`).
 */
export function TopBar(props: {
  page: Page;
  session: Session | null; // null = logged out
  menu: MenuState;
  onMenu: (menu: MenuState) => void;
  onNavigate: (page: Page) => void;
  onLogOut: () => void;
  /** Settings changed: the planner uses the new trip defaults. */
  onDefaultsChange: (defaults: TripDefaults) => void;
  /** The food the traveller misses from home ('' = not chosen), shared with the plan's "Food from home". */
  homeFood: string;
  onHomeFoodChange: (cuisine: string) => void;
  /** Drawn over the home page's photo: white title, see-through button. */
  onPhoto?: boolean;
  /** This login may open the admin page (the owner): the menu shows a link to it. */
  isAdmin?: boolean;
}) {
  const { open, section } = props.menu;
  const close = () => props.onMenu(MENU_CLOSED);

  // Esc closes the menu on the website
  useEffect(() => {
    if (!open || !onWeb) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && props.onMenu(MENU_CLOSED);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, props]);

  const session = props.session;

  function go(page: Page) {
    close();
    props.onNavigate(page);
  }

  /** Opens a part of the menu, or hides it if it's already open (only one is open at a time). */
  function toggle(part: MenuSection) {
    props.onMenu({ open: true, section: section === part ? null : part });
  }

  /** A menu line that opens a part below it, with an arrow that turns when it's open. */
  const sectionLine = (part: MenuSection, icon: string, label: string) => {
    const expanded = section === part;
    return (
      <Pressable
        onPress={() => toggle(part)}
        style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
          styles.item,
          (pressed || hovered) && styles.itemHover,
          expanded && styles.itemCurrent,
        ]}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
      >
        <Text style={styles.itemIcon}>{icon}</Text>
        <Text style={[styles.itemText, styles.flex, expanded && styles.itemTextCurrent]}>{label}</Text>
        <Text style={[styles.arrow, expanded && styles.arrowOpen]}>›</Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.bar}>
      <Pressable onPress={() => go('plan')} accessibilityRole="link" accessibilityLabel="TripMate home">
        <Text style={[styles.brand, props.onPhoto && styles.brandOnPhoto]}>TripMate</Text>
      </Pressable>
      <Pressable
        onPress={() => props.onMenu({ open: true, section: null })}
        style={({ pressed }) => [styles.menuButton, props.onPhoto && styles.menuButtonOnPhoto, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Open menu"
        hitSlop={8}
      >
        <Text style={[styles.menuIcon, props.onPhoto && styles.onPhotoText]}>☰</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        {/* Tapping the dimmed area closes the menu */}
        <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Close menu">
          {/* Taps inside the panel stay inside it */}
          <Pressable style={styles.panel} onPress={() => {}} accessibilityRole="menu">
            <View style={styles.panelHeader}>
              <View style={styles.flex}>
                <Text style={styles.panelTitle}>Menu</Text>
                <Text style={styles.who} numberOfLines={1}>
                  {session?.user.email ?? 'Not logged in'}
                </Text>
              </View>
              <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close menu" hitSlop={8}>
                <Text style={styles.close}>✕</Text>
              </Pressable>
            </View>

            <ScrollView style={styles.flex} contentContainerStyle={styles.list}>
              {session ? (
                <>
                  {sectionLine('profile', '👤', 'Profile')}
                  {section === 'profile' ? (
                    <Appear>
                      <View style={styles.sectionBox}>
                        <ProfileSection session={session} />
                      </View>
                    </Appear>
                  ) : null}
                  {props.isAdmin ? (
                    <Pressable
                      onPress={() => go('admin')}
                      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                        styles.item,
                        (pressed || hovered) && styles.itemHover,
                        ADMIN_PAGES.has(props.page) && styles.itemCurrent,
                      ]}
                      accessibilityRole="menuitem"
                      aria-current={ADMIN_PAGES.has(props.page) ? 'page' : undefined}
                    >
                      <Text style={styles.itemIcon}>📊</Text>
                      <Text style={[styles.itemText, ADMIN_PAGES.has(props.page) && styles.itemTextCurrent]}>Admin</Text>
                    </Pressable>
                  ) : null}
                </>
              ) : (
                <Pressable
                  onPress={() => go('login')}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.item,
                    (pressed || hovered) && styles.itemHover,
                    props.page === 'login' && styles.itemCurrent,
                  ]}
                  accessibilityRole="menuitem"
                  aria-current={props.page === 'login' ? 'page' : undefined}
                >
                  <Text style={styles.itemIcon}>🔑</Text>
                  <Text style={[styles.itemText, props.page === 'login' && styles.itemTextCurrent]}>
                    Log in or create account
                  </Text>
                </Pressable>
              )}

              {sectionLine('settings', '⚙️', 'Settings')}
              {section === 'settings' ? (
                <Appear>
                  <View style={styles.sectionBox}>
                    <SettingsSection
                      onChange={props.onDefaultsChange}
                      homeFood={props.homeFood}
                      onHomeFoodChange={props.onHomeFoodChange}
                    />
                  </View>
                </Appear>
              ) : null}

              {session ? (
                <>
                  <View style={styles.divider} />
                  <Pressable
                    onPress={() => {
                      close();
                      props.onLogOut();
                    }}
                    style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                      styles.item,
                      (pressed || hovered) && styles.itemHover,
                    ]}
                    accessibilityRole="menuitem"
                  >
                    <Text style={styles.itemIcon}>↩︎</Text>
                    <Text style={styles.itemText}>Log out</Text>
                  </Pressable>
                </>
              ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

/**
 * Plan · My trips · Packing · Money (or the admin pages' tabs): always on screen, the page you're on is underlined
 * in orange.
 */
export function TabBar(props: { page: Page; onNavigate: (page: Page) => void; onPhoto?: boolean; tabs?: Item[] }) {
  return (
    <View style={[styles.tabs, props.onPhoto && styles.tabsOnPhoto]} accessibilityRole="tablist">
      {(props.tabs ?? TABS).map((tab) => {
        const current = tab.page === props.page;
        return (
          <Pressable
            key={tab.page}
            onPress={() => props.onNavigate(tab.page)}
            style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
              styles.tab,
              (pressed || hovered) && !current && (props.onPhoto ? styles.tabHoverOnPhoto : styles.tabHover),
              current && styles.tabCurrent,
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: current }}
            aria-selected={current}
          >
            <Text style={styles.tabIcon}>{tab.icon}</Text>
            <Text
              style={[styles.tabText, props.onPhoto && styles.onPhotoText, current && styles.tabTextCurrent]}
              numberOfLines={1}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  brand: { fontSize: 28, fontWeight: '700', color: '#0B3B5B' },
  menuButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#D5D9DE',
  },
  pressed: { opacity: 0.7 },
  menuIcon: { fontSize: 20, color: '#0B3B5B' },
  backdrop: { flex: 1, backgroundColor: 'rgba(11, 59, 91, 0.35)', alignItems: 'flex-end' },
  // A panel on the right, full height; never wider than the screen on phones
  panel: {
    width: 360,
    maxWidth: '92%',
    height: '100%',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 12,
  },
  list: { gap: 4, paddingBottom: 12 },
  // An opened part (Profile, Settings), tucked under its menu line
  sectionBox: {
    backgroundColor: colors.page,
    borderRadius: 12,
    padding: 14,
    marginTop: 2,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#F0E6DF',
  },
  arrow: { fontSize: 22, color: '#999', transform: [{ rotate: '0deg' }], lineHeight: 22 },
  arrowOpen: { color: colors.menuSelectedText, transform: [{ rotate: '90deg' }] },
  panelHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12, gap: 12 },
  flex: { flex: 1 },
  panelTitle: { fontSize: 20, fontWeight: '700', color: '#0B3B5B' },
  who: { fontSize: 13, color: '#666', marginTop: 2 },
  close: { fontSize: 18, color: '#0B3B5B', padding: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 10, borderRadius: 10 },
  itemCurrent: { backgroundColor: colors.menuSelected },
  itemHover: { backgroundColor: colors.menuHover },
  itemIcon: { fontSize: 18, width: 24, textAlign: 'center' },
  itemText: { fontSize: 16, color: '#222' },
  itemTextCurrent: { color: colors.menuSelectedText, fontWeight: '700' },
  divider: { height: 1, backgroundColor: '#EEF0F2', marginVertical: 8 },
  tabs: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 4,
    gap: 4,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#ECE6E1',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabHover: { backgroundColor: colors.menuHover },
  tabCurrent: { backgroundColor: colors.menuSelected, borderBottomColor: colors.button },
  tabIcon: { fontSize: 18 },
  tabText: { fontSize: 13, color: '#444', marginTop: 2 },
  tabTextCurrent: { color: colors.menuSelectedText, fontWeight: '700' },
  // Over the home page's photo
  brandOnPhoto: { color: '#fff', textShadowColor: 'rgba(0,0,0,0.3)', textShadowRadius: 8 },
  menuButtonOnPhoto: { backgroundColor: 'rgba(255,255,255,0.16)', borderColor: 'rgba(255,255,255,0.55)' },
  onPhotoText: { color: '#fff' },
  tabsOnPhoto: { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'rgba(255,255,255,0.35)' },
  tabHoverOnPhoto: { backgroundColor: 'rgba(255,255,255,0.18)' },
});
