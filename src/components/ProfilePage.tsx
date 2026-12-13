import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';

import { deleteAccount } from '../api';
import { supabase } from '../supabase';
import { colors } from '../theme';

const DELETE_WARNING = 'This deletes your login and all your saved trips. It can’t be undone.';

/** Asks before deleting. Native apps get a system dialog; the browser gets its own confirm box. */
function confirmDelete(onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`Delete your account?\n\n${DELETE_WARNING}`)) onConfirm();
    return;
  }
  Alert.alert('Delete your account?', DELETE_WARNING, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete account', style: 'destructive', onPress: onConfirm },
  ]);
}

function tell(title: string, message?: string) {
  if (Platform.OS === 'web') {
    globalThis.alert?.(message ? `${title}\n\n${message}` : title);
  } else {
    Alert.alert(title, message);
  }
}

function joinedOn(isoDate: string | undefined): string | null {
  if (!isoDate) return null;
  const date = new Date(isoDate);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The logged-in user's account: email, when they joined, Log out and Delete account (Apple requires the last one). */
export function ProfilePage(props: { session: Session; onBack: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const joined = joinedOn(props.session.user.created_at);

  async function onDeleteAccount() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      // The login no longer exists on Supabase, so only clear it from this browser / phone
      await supabase?.auth.signOut({ scope: 'local' });
      tell('Your account has been deleted', 'Your login and saved trips are gone.');
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Could not delete your account');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <View style={styles.page}>
      <Pressable onPress={props.onBack} accessibilityRole="link" style={styles.back} hitSlop={8}>
        <Text style={styles.link}>← Back to trip planner</Text>
      </Pressable>
      <Text style={styles.heading} role="heading">
        Profile
      </Text>

      <View style={styles.card}>
        <Text style={styles.label}>Email</Text>
        <Text style={styles.value}>{props.session.user.email}</Text>
        {joined ? (
          <>
            <Text style={styles.label}>Member since</Text>
            <Text style={styles.value}>{joined}</Text>
          </>
        ) : null}
        <Pressable
          onPress={() => supabase?.auth.signOut()}
          style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>Log out</Text>
        </Pressable>
      </View>

      <View style={[styles.card, styles.dangerCard]}>
        <Text style={styles.dangerTitle}>Delete account</Text>
        <Text style={styles.muted}>{DELETE_WARNING}</Text>
        {deleting ? (
          <View style={styles.row}>
            <ActivityIndicator size="small" />
            <Text style={styles.muted}>Deleting your account…</Text>
          </View>
        ) : (
          <Pressable
            onPress={() => confirmDelete(onDeleteAccount)}
            style={({ pressed }) => [styles.danger, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.dangerText}>Delete my account</Text>
          </Pressable>
        )}
        {deleteError ? <Text style={styles.error}>{deleteError}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: 48, gap: 12 },
  back: { alignSelf: 'flex-start' },
  link: { color: colors.link, fontWeight: '600', fontSize: 14 },
  heading: { fontSize: 24, fontWeight: '700', color: '#0B3B5B' },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 18, borderWidth: 1, borderColor: '#E3E7EB', gap: 4 },
  label: { fontSize: 13, color: '#777', marginTop: 6 },
  value: { fontSize: 16, color: '#222' },
  secondary: {
    borderWidth: 1,
    borderColor: colors.button,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 14,
  },
  secondaryText: { color: colors.button, fontWeight: '700', fontSize: 16 },
  pressed: { opacity: 0.7 },
  dangerCard: { borderColor: '#F3C7CD' },
  dangerTitle: { fontSize: 17, fontWeight: '700', color: '#B00020' },
  muted: { color: '#666', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  danger: { backgroundColor: '#B00020', borderRadius: 12, paddingVertical: 11, alignItems: 'center', marginTop: 10 },
  dangerText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  error: { color: '#B00020', backgroundColor: '#FDECEE', fontSize: 13, padding: 10, borderRadius: 10, marginTop: 8 },
});
