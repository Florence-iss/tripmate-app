import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';

import { deleteAccount } from '../api';
import { emailLink, supabase } from '../supabase';
import { confirmProblem, newPasswordProblem } from '../validation';
import { FieldError, friendly, PasswordChecklist, PasswordInput } from './LoginPage';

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

/** Where an email link sent the user (website only), as a note to show once. Broken links show on the login page. */
function noteFromEmailLink(): string | null {
  if (emailLink?.kind === 'signup') {
    return 'Your email is confirmed and you’re logged in. If you signed up in the TripMate app, you can log in there now too.';
  }
  return null;
}

/**
 * Top bar: "Log in" when signed out (opens the login page), or the user's email + My trips + Log out,
 * with "Delete account" underneath (Apple requires apps with sign-up to offer it in the app).
 * After a "reset password" email link, it asks for the new password instead.
 */
export function AccountBar(props: { session: Session | null; onShowTrips: () => void; onLogin: () => void }) {
  const [recovering, setRecovering] = useState(emailLink?.kind === 'recovery');
  const [note, setNote] = useState<string | null>(noteFromEmailLink);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function onDeleteAccount() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      // The login no longer exists on Supabase, so only clear it from this phone
      await supabase?.auth.signOut({ scope: 'local' });
      tell('Your account has been deleted', 'Your login and saved trips are gone.');
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : 'Could not delete your account');
    } finally {
      setDeleting(false);
    }
  }

  if (!supabase) {
    return <Text style={styles.muted}>Login isn’t set up yet (Supabase settings missing).</Text>;
  }

  const noteBox = note ? <Note text={note} onClose={() => setNote(null)} /> : null;

  if (props.session && recovering) {
    return (
      <NewPasswordCard
        email={props.session.user.email ?? ''}
        onDone={() => {
          setRecovering(false);
          setNote('Your new password is saved. You’re logged in.');
        }}
      />
    );
  }
  if (props.session) {
    return (
      <View style={styles.account}>
        {noteBox}
        <View style={styles.bar}>
          <Text style={styles.email} numberOfLines={1}>
            {props.session.user.email}
          </Text>
          <Pressable onPress={props.onShowTrips} accessibilityRole="button">
            <Text style={styles.link}>My trips</Text>
          </Pressable>
          <Pressable onPress={() => supabase?.auth.signOut()} accessibilityRole="button">
            <Text style={styles.link}>Log out</Text>
          </Pressable>
        </View>
        {deleting ? (
          <View style={styles.deleteRow}>
            <ActivityIndicator size="small" />
            <Text style={styles.muted}>Deleting your account…</Text>
          </View>
        ) : (
          <Pressable
            onPress={() => confirmDelete(onDeleteAccount)}
            accessibilityRole="button"
            style={styles.deleteRow}
          >
            <Text style={styles.deleteLink}>Delete account</Text>
          </Pressable>
        )}
        {deleteError ? <Text style={styles.error}>{deleteError}</Text> : null}
      </View>
    );
  }
  return (
    <View style={styles.account}>
      {noteBox}
      <Pressable onPress={props.onLogin} accessibilityRole="link">
        <Text style={styles.link}>Log in or sign up to save trips</Text>
      </Pressable>
    </View>
  );
}

function Note(props: { text: string; onClose: () => void }) {
  return (
    <View style={styles.note}>
      <Text style={styles.noteText}>{props.text}</Text>
      <Pressable onPress={props.onClose} accessibilityRole="button" accessibilityLabel="Close message" hitSlop={8}>
        <Text style={styles.noteClose}>✕</Text>
      </Pressable>
    </View>
  );
}

/** Shown after a reset-password email link: the link logged the user in, now they pick a new password. */
function NewPasswordCard(props: { email: string; onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState({ password: false, confirm: false });
  const [submitted, setSubmitted] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  const passwordError = newPasswordProblem(password, props.email);
  const confirmError = confirmProblem(password, confirm);
  const showPasswordError = submitted || touched.password ? passwordError : null;
  const showConfirmError = submitted || touched.confirm ? confirmError : null;

  async function save() {
    if (!supabase || busy) return;
    setError(null);
    setSubmitted(true);
    if (passwordError) return passwordRef.current?.focus();
    if (confirmError) return confirmRef.current?.focus();
    setBusy(true);
    const { error: e } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (e) setError(friendly(e));
    else props.onDone();
  }

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Choose a new password</Text>
      <Text style={styles.label}>New password</Text>
      <PasswordInput
        ref={passwordRef}
        value={password}
        onChangeText={setPassword}
        onBlur={() => setTouched((t) => ({ ...t, password: true }))}
        invalid={!!showPasswordError}
        isNew
        returnKeyType="next"
        onSubmitEditing={() => confirmRef.current?.focus()}
        accessibilityLabel="New password"
      />
      <PasswordChecklist password={password} email={props.email} />
      <FieldError text={showPasswordError} />
      <Text style={styles.label}>Confirm new password</Text>
      <PasswordInput
        ref={confirmRef}
        value={confirm}
        onChangeText={setConfirm}
        onBlur={() => setTouched((t) => ({ ...t, confirm: true }))}
        invalid={!!showConfirmError}
        isNew
        returnKeyType="go"
        onSubmitEditing={save}
        accessibilityLabel="Confirm new password"
      />
      <FieldError text={showConfirmError} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable
        style={({ pressed }) => [styles.primary, (pressed || busy) && styles.pressed]}
        onPress={save}
        disabled={busy}
        accessibilityRole="button"
      >
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Save new password</Text>}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  account: { marginBottom: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  deleteRow: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  deleteLink: { color: '#B00020', fontSize: 13 },
  email: { flex: 1, color: '#555', fontSize: 13 },
  link: { color: '#0B5CAD', fontWeight: '600', fontSize: 14, marginBottom: 12 },
  muted: { color: '#777', fontSize: 13, marginBottom: 8 },
  error: { color: '#B00020', backgroundColor: '#FDECEE', fontSize: 13, padding: 10, borderRadius: 10, marginBottom: 8 },
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#E8F5F3',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  noteText: { flex: 1, color: '#0B4F4C', fontSize: 14 },
  noteClose: { color: '#0B4F4C', fontSize: 14 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E3E7EB',
  },
  cardTitle: { fontSize: 20, fontWeight: '700', color: '#0B3B5B', marginBottom: 6 },
  label: { fontSize: 13, color: '#555', marginBottom: 4, marginTop: 6 },
  primary: {
    backgroundColor: '#0B7A75',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 10,
  },
  pressed: { opacity: 0.7 },
  primaryText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
