import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { onWeb, type Page } from '../navigation';
import { colors } from '../theme';

type Item = { page: Page; label: string; icon: string };

/** The main pages, as tabs under the top bar. */
const TABS: Item[] = [
  { page: 'plan', label: 'Plan', icon: '🧭' },
  { page: 'trips', label: 'My trips', icon: '🧳' },
  { page: 'packing', label: 'Packing', icon: '🎒' },
  { page: 'money', label: 'Money', icon: '💱' },
];

/**
 * The bar at the top of every page: "TripMate" (back to the planner) and a ☰ button that opens the menu.
 * The menu holds the account (Profile or Log in, Log out) and Settings; the main pages are tabs (`TabBar`).
 */
export function TopBar(props: {
  page: Page;
  email: string | null; // null = logged out
  onNavigate: (page: Page) => void;
  onLogOut: () => void;
  /** Drawn over the home page's photo: white title, see-through button. */
  onPhoto?: boolean;
}) {
  const [open, setOpen] = useState(false);

  // Esc closes the menu on the website
  useEffect(() => {
    if (!open || !onWeb) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const loggedIn = props.email !== null;
  const items: Item[] = [
    loggedIn
      ? { page: 'profile', label: 'Profile', icon: '👤' }
      : { page: 'login', label: 'Log in or create account', icon: '🔑' },
    { page: 'settings', label: 'Settings', icon: '⚙️' },
  ];

  function go(page: Page) {
    setOpen(false);
    props.onNavigate(page);
  }

  return (
    <View style={styles.bar}>
      <Pressable onPress={() => go('plan')} accessibilityRole="link" accessibilityLabel="TripMate home">
        <Text style={[styles.brand, props.onPhoto && styles.brandOnPhoto]}>TripMate</Text>
      </Pressable>
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.menuButton, props.onPhoto && styles.menuButtonOnPhoto, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Open menu"
        hitSlop={8}
      >
        <Text style={[styles.menuIcon, props.onPhoto && styles.onPhotoText]}>☰</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        {/* Tapping the dimmed area closes the menu */}
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel="Close menu">
          {/* Taps inside the panel stay inside it */}
          <Pressable style={styles.panel} onPress={() => {}} accessibilityRole="menu">
            <View style={styles.panelHeader}>
              <View style={styles.flex}>
                <Text style={styles.panelTitle}>Menu</Text>
                <Text style={styles.who} numberOfLines={1}>
                  {props.email ?? 'Not logged in'}
                </Text>
              </View>
              <Pressable onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Close menu" hitSlop={8}>
                <Text style={styles.close}>✕</Text>
              </Pressable>
            </View>

            {items.map((item) => {
              const current = item.page === props.page;
              return (
                <Pressable
                  key={item.page}
                  onPress={() => go(item.page)}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.item,
                    (pressed || hovered) && styles.itemHover,
                    current && styles.itemCurrent, // the page you're on stays peach, even under the mouse
                  ]}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: current }}
                  aria-current={current ? 'page' : undefined}
                >
                  <Text style={styles.itemIcon}>{item.icon}</Text>
                  <Text style={[styles.itemText, current && styles.itemTextCurrent]}>{item.label}</Text>
                </Pressable>
              );
            })}

            {loggedIn ? (
              <>
                <View style={styles.divider} />
                <Pressable
                  onPress={() => {
                    setOpen(false);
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
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

/** Plan · My trips · Packing · Money: always on screen, the page you're on is underlined in orange. */
export function TabBar(props: { page: Page; onNavigate: (page: Page) => void; onPhoto?: boolean }) {
  return (
    <View style={[styles.tabs, props.onPhoto && styles.tabsOnPhoto]} accessibilityRole="tablist">
      {TABS.map((tab) => {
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
    width: 300,
    maxWidth: '85%',
    height: '100%',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 24,
    gap: 4,
  },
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
