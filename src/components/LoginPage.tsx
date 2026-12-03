import { useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { AuthError } from '@supabase/supabase-js';

import { emailLink, emailLinkTarget, supabase } from '../supabase';
import {
  confirmProblem,
  emailProblem,
  loginPasswordProblem,
  MAX_PASSWORD,
  newPasswordProblem,
  passwordRules,
} from '../validation';

const PRIVACY_URL = 'https://florence-iss.github.io/tripmate-app/privacy.html';
const RESEND_WAIT_SECONDS = 60;

/** Supabase's error messages, in plain words. */
export function friendly(error: AuthError | Error): string {
  const code = 'code' in error ? error.code : undefined;
  switch (code) {
    case 'invalid_credentials':
      return 'Wrong email or password.';
    case 'email_not_confirmed':
      return 'Please confirm your email first: tap the link we emailed you.';
    case 'user_already_exists':
    case 'email_exists':
      return 'There’s already an account with this email. Log in instead.';
    case 'weak_password':
      return 'Please choose a stronger password: longer, with letters and numbers.';
    case 'same_password':
      return 'Please choose a password different from your old one.';
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Please check your email address.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many tries. Please wait a few minutes and try again.';
  }
  if ('status' in error && error.status === 0) return 'Can’t reach the login service. Check your internet connection.';
  return error.message || 'Something went wrong. Please try again.';
}

/**
 * The login page (its own page, /login on the website): log in, create an account, or get a
 * reset-password email. Leaves itself once the user is logged in (App watches the login state).
 */
export function LoginPage(props: { onBack: () => void }) {
  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Pressable onPress={props.onBack} accessibilityRole="link" style={styles.back} hitSlop={8}>
        <Text style={styles.link}>← Back to trip planner</Text>
      </Pressable>
      <Text style={styles.brand}>TripMate</Text>
      {supabase ? (
        <LoginCard onClose={props.onBack} />
      ) : (
        <Text style={styles.muted}>Login isn’t set up yet (Supabase settings missing).</Text>
      )}
    </ScrollView>
  );
}

type Mode = 'login' | 'signup' | 'forgot' | 'sentConfirm' | 'sentReset';
type FieldName = 'email' | 'password' | 'confirm';

const TITLES: Record<Mode, string> = {
  login: 'Log in',
  signup: 'Create your account',
  forgot: 'Reset your password',
  sentConfirm: 'Check your email',
  sentReset: 'Check your email',
};

function LoginCard(props: { onClose: () => void }) {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  // A message from Supabase (or an expired email link), shown above the button
  const [error, setError] = useState<string | null>(emailLink?.kind === 'error' ? emailLink.message : null);
  const [canResend, setCanResend] = useState(false); // after "please confirm your email first"
  // A field's problem shows once the user has left that field, or after they press the button
  const [touched, setTouched] = useState<Record<FieldName, boolean>>({ email: false, password: false, confirm: false });
  const [submitted, setSubmitted] = useState(false);
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  const isSignup = mode === 'signup';
  const problems: Record<FieldName, string | null> = {
    email: emailProblem(email),
    password:
      mode === 'forgot' ? null : isSignup ? newPasswordProblem(password, email) : loginPasswordProblem(password),
    confirm: isSignup ? confirmProblem(password, confirm) : null,
  };
  const shown = (field: FieldName) => (submitted || touched[field] ? problems[field] : null);
  const touch = (field: FieldName) => setTouched((t) => ({ ...t, [field]: true }));

  function switchTo(next: Mode) {
    setMode(next);
    setError(null);
    setCanResend(false);
    setPassword('');
    setConfirm('');
    setSubmitted(false);
    setTouched((t) => ({ email: t.email, password: false, confirm: false }));
  }

  async function submit() {
    if (!supabase || busy) return;
    setError(null);
    setCanResend(false);
    setSubmitted(true);
    const firstBad = (['email', 'password', 'confirm'] as const).find((field) => problems[field]);
    if (firstBad) {
      ({ email: emailRef, password: passwordRef, confirm: confirmRef })[firstBad].current?.focus();
      return;
    }

    const address = email.trim();
    setBusy(true);
    try {
      if (mode === 'login') {
        const { error: e } = await supabase.auth.signInWithPassword({ email: address, password });
        if (e) {
          setError(friendly(e));
          setCanResend(e.code === 'email_not_confirmed');
        }
        // Success: the session arrives through onAuthStateChange and App leaves this page
      } else if (mode === 'signup') {
        const { data, error: e } = await supabase.auth.signUp({
          email: address,
          password,
          options: { emailRedirectTo: emailLinkTarget() },
        });
        if (e) {
          setError(friendly(e));
        } else if (data.user && data.user.identities?.length === 0) {
          // Supabase hides whether an email is taken; an empty identity list means it is
          switchTo('login');
          setError('There’s already an account with this email. Log in instead.');
        } else if (!data.session) {
          switchTo('sentConfirm');
        }
      } else if (mode === 'forgot') {
        const { error: e } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: emailLinkTarget() });
        if (e) setError(friendly(e));
        else switchTo('sentReset');
      }
    } catch (e) {
      setError(friendly(e instanceof Error ? e : new Error(String(e))));
    } finally {
      setBusy(false);
    }
  }

  if (mode === 'sentConfirm' || mode === 'sentReset') {
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>{TITLES[mode]}</Text>
        <Text style={styles.body}>
          We sent a link to <Text style={styles.bold}>{email.trim()}</Text>.{' '}
          {mode === 'sentConfirm'
            ? 'Tap it to confirm your email, and you’re ready to go.'
            : 'Tap it to choose a new password.'}
        </Text>
        <Text style={styles.muted}>No email after a few minutes? Check your spam folder.</Text>
        {mode === 'sentConfirm' ? <ResendButton email={email.trim()} /> : null}
        <Pressable onPress={() => switchTo('login')} accessibilityRole="button">
          <Text style={styles.link}>Back to log in</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} role="heading">
          {TITLES[mode]}
        </Text>
        <Pressable onPress={props.onClose} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.link}>Not now</Text>
        </Pressable>
      </View>
      <Text style={styles.muted}>
        {mode === 'forgot'
          ? 'Enter your email and we’ll send you a link to choose a new password.'
          : 'Save your trips and get real plans made by AI.'}
      </Text>

      <Text style={styles.label}>Email</Text>
      <TextInput
        ref={emailRef}
        style={[styles.input, shown('email') && styles.inputInvalid]}
        value={email}
        onChangeText={setEmail}
        onBlur={() => touch('email')}
        placeholder="you@example.com"
        placeholderTextColor="#AAA"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        maxLength={254}
        returnKeyType={mode === 'forgot' ? 'send' : 'next'}
        onSubmitEditing={() => (mode === 'forgot' ? submit() : passwordRef.current?.focus())}
        submitBehavior={mode === 'forgot' ? 'blurAndSubmit' : 'submit'}
        accessibilityLabel="Email"
      />
      <FieldError text={shown('email')} />

      {mode !== 'forgot' ? (
        <>
          <Text style={styles.label}>Password</Text>
          <PasswordInput
            ref={passwordRef}
            value={password}
            onChangeText={setPassword}
            onBlur={() => touch('password')}
            invalid={!!shown('password')}
            isNew={isSignup}
            returnKeyType={isSignup ? 'next' : 'go'}
            onSubmitEditing={() => (isSignup ? confirmRef.current?.focus() : submit())}
            accessibilityLabel="Password"
          />
          {isSignup ? <PasswordChecklist password={password} email={email} /> : null}
          <FieldError text={shown('password')} />

          {isSignup ? (
            <>
              <Text style={styles.label}>Confirm password</Text>
              <PasswordInput
                ref={confirmRef}
                value={confirm}
                onChangeText={setConfirm}
                onBlur={() => touch('confirm')}
                invalid={!!shown('confirm')}
                isNew
                returnKeyType="go"
                onSubmitEditing={submit}
                accessibilityLabel="Confirm password"
              />
              <FieldError text={shown('confirm')} />
            </>
          ) : null}
        </>
      ) : null}

      {error ? (
        <Text style={styles.error} role="alert">
          {error}
        </Text>
      ) : null}
      {canResend ? <ResendButton email={email.trim()} /> : null}

      <Pressable
        style={({ pressed }) => [styles.primary, (pressed || busy) && styles.pressed]}
        onPress={submit}
        disabled={busy}
        accessibilityRole="button"
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryText}>
            {mode === 'login' ? 'Log in' : isSignup ? 'Create account' : 'Send reset link'}
          </Text>
        )}
      </Pressable>

      {mode === 'login' ? (
        <Pressable onPress={() => switchTo('forgot')} accessibilityRole="button" style={styles.center}>
          <Text style={styles.link}>Forgot password?</Text>
        </Pressable>
      ) : null}

      {isSignup ? (
        <Text style={styles.small}>
          By creating an account you agree to our{' '}
          <Text style={styles.inlineLink} onPress={() => Linking.openURL(PRIVACY_URL)}>
            Privacy Policy
          </Text>
          .
        </Text>
      ) : null}

      <View style={styles.divider} />
      <View style={styles.switchRow}>
        <Text style={styles.body}>
          {mode === 'login' ? 'New to TripMate?' : isSignup ? 'Already have an account?' : 'Remembered it?'}
        </Text>
        <Pressable onPress={() => switchTo(mode === 'login' ? 'signup' : 'login')} accessibilityRole="button">
          <Text style={styles.link}>{mode === 'login' ? 'Create an account' : 'Log in'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** A field's problem, in red under the box. */
export function FieldError(props: { text: string | null }) {
  if (!props.text) return null;
  return (
    <Text style={styles.fieldError} role="alert">
      {props.text}
    </Text>
  );
}

/** Ticks off the new-password rules as the user types. */
export function PasswordChecklist(props: { password: string; email: string }) {
  return (
    <View style={styles.checklist}>
      {passwordRules(props.password, props.email).map((rule) => (
        <Text key={rule.label} style={[styles.rule, rule.ok && props.password ? styles.ruleOk : null]}>
          {rule.ok && props.password ? '✓' : '○'} {rule.label}
        </Text>
      ))}
    </View>
  );
}

/** Sends the confirmation email again, at most once a minute. */
function ResendButton(props: { email: string }) {
  const [wait, setWait] = useState(0);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function resend() {
    if (!supabase || wait > 0) return;
    setWait(RESEND_WAIT_SECONDS);
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: props.email,
      options: { emailRedirectTo: emailLinkTarget() },
    });
    setMessage(error ? friendly(error) : 'Sent. Check your inbox.');
  }

  return (
    <View>
      <Pressable onPress={resend} disabled={wait > 0} accessibilityRole="button">
        <Text style={[styles.link, wait > 0 && styles.disabled]}>
          {wait > 0 ? `Resend email (wait ${wait}s)` : 'Resend confirmation email'}
        </Text>
      </Pressable>
      {message ? <Text style={styles.muted}>{message}</Text> : null}
    </View>
  );
}

/** A password box with Show / Hide. Red border when `invalid`. */
export function PasswordInput({
  ref,
  ...props
}: {
  value: string;
  onChangeText: (text: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  isNew: boolean;
  returnKeyType: 'next' | 'go';
  onSubmitEditing: () => void;
  accessibilityLabel: string;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <View style={styles.passwordRow}>
      <TextInput
        ref={ref}
        style={[styles.input, styles.passwordInput, props.invalid && styles.inputInvalid]}
        value={props.value}
        onChangeText={props.onChangeText}
        onBlur={props.onBlur}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete={props.isNew ? 'new-password' : 'current-password'}
        textContentType={props.isNew ? 'newPassword' : 'password'}
        maxLength={props.isNew ? MAX_PASSWORD + 1 : undefined}
        returnKeyType={props.returnKeyType}
        onSubmitEditing={props.onSubmitEditing}
        submitBehavior={props.returnKeyType === 'next' ? 'submit' : 'blurAndSubmit'}
        accessibilityLabel={props.accessibilityLabel}
      />
      <Pressable
        onPress={() => setVisible((v) => !v)}
        style={styles.showButton}
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}
      >
        <Text style={styles.showText}>{visible ? 'Hide' : 'Show'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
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
  error: { color: '#B00020', backgroundColor: '#FDECEE', fontSize: 13, padding: 10, borderRadius: 10, marginBottom: 8 },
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
  // maxWidth keeps the form a comfortable width on computer screens
  page: { padding: 16, paddingBottom: 48, width: '100%', maxWidth: 460, alignSelf: 'center' },
  back: { alignSelf: 'flex-start', marginBottom: 4 },
  brand: { fontSize: 32, fontWeight: '700', color: '#0B3B5B', marginBottom: 16 },
  link: { color: '#0B5CAD', fontWeight: '600', fontSize: 14, marginBottom: 12 },
  inlineLink: { color: '#0B5CAD', fontWeight: '600' },
  disabled: { color: '#999' },
  muted: { color: '#777', fontSize: 13, marginBottom: 8 },
  small: { color: '#777', fontSize: 12, textAlign: 'center', marginTop: 4 },
  body: { color: '#333', fontSize: 14, marginBottom: 8 },
  bold: { fontWeight: '700' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  input: {
    borderWidth: 1,
    borderColor: '#D5D9DE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    backgroundColor: '#fff',
  },
  inputInvalid: { borderColor: '#B00020', backgroundColor: '#FFF8F8' },
  fieldError: { color: '#B00020', fontSize: 13, marginTop: 4 },
  checklist: { marginTop: 6, gap: 2 },
  rule: { color: '#777', fontSize: 13 },
  ruleOk: { color: '#0B7A75' },
  passwordRow: { flexDirection: 'row', alignItems: 'center' },
  passwordInput: { flex: 1, paddingRight: 64 },
  showButton: { position: 'absolute', right: 0, paddingHorizontal: 12, paddingVertical: 10 },
  showText: { color: '#0B7A75', fontWeight: '600', fontSize: 14 },
  center: { alignItems: 'center' },
  divider: { height: 1, backgroundColor: '#EEF0F2', marginVertical: 10 },
  switchRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', gap: 6 },
});
