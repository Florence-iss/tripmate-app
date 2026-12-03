/**
 * Checks for the login and sign-up forms, run in the app before anything is sent to Supabase.
 * They catch typos early with a clear message; Supabase still does its own checks.
 */

/** New passwords need at least this many characters (Supabase's own minimum is lower, so this is stricter). */
export const MIN_PASSWORD = 8;
/** Supabase can't use more than 72 characters of a password, so longer ones are refused. */
export const MAX_PASSWORD = 72;
const MAX_EMAIL = 254;

// something@something.something, with no spaces and a 2+ letter ending (.com, .sg, .co.uk …)
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;

/** What's wrong with an email address, or null if it looks fine. */
export function emailProblem(raw: string): string | null {
  const email = raw.trim();
  if (!email) return 'Please enter your email address.';
  if (email.length > MAX_EMAIL) return 'That email address is too long.';
  if (/\s/.test(email)) return 'Email addresses can’t contain spaces.';
  if (!email.includes('@')) return 'Your email address needs an @, like you@example.com.';
  if (email.includes('..')) return 'Your email address has two dots in a row.';
  if (!EMAIL_PATTERN.test(email)) return 'Please check your email address, like you@example.com.';
  return null;
}

/** One rule for a new password: its checklist text, the message when it's broken, and whether it's met. */
export type PasswordRule = { label: string; problem: string; ok: boolean };

/** The rules a new password must meet, each marked met or not (shown as a checklist while typing). */
export function passwordRules(password: string, email: string): PasswordRule[] {
  const emailName = email.trim().toLowerCase().split('@')[0];
  return [
    {
      label: `At least ${MIN_PASSWORD} characters`,
      problem: `Your password needs at least ${MIN_PASSWORD} characters.`,
      ok: password.length >= MIN_PASSWORD,
    },
    { label: 'At least one letter', problem: 'Your password needs at least one letter.', ok: /\p{L}/u.test(password) },
    { label: 'At least one number', problem: 'Your password needs at least one number.', ok: /\d/.test(password) },
    {
      label: 'Doesn’t contain your email name',
      problem: 'Your password shouldn’t contain the first part of your email.',
      ok: password.length === 0 || emailName.length < 3 || !password.toLowerCase().includes(emailName),
    },
  ];
}

/** What's wrong with a NEW password (sign-up or reset), or null if it's fine. */
export function newPasswordProblem(password: string, email = ''): string | null {
  if (!password) return 'Please choose a password.';
  if (password.length > MAX_PASSWORD) return `Your password can be at most ${MAX_PASSWORD} characters.`;
  if (password !== password.trim()) return 'Your password can’t start or end with a space.';
  return passwordRules(password, email).find((rule) => !rule.ok)?.problem ?? null;
}

/** Logging in only checks that a password was typed: older accounts may have shorter passwords. */
export function loginPasswordProblem(password: string): string | null {
  return password ? null : 'Please enter your password.';
}

export function confirmProblem(password: string, confirm: string): string | null {
  if (!confirm) return 'Please type your password again.';
  return password === confirm ? null : 'The two passwords don’t match.';
}
