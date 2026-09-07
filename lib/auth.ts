import { EMAIL_OTP_LENGTH } from '@/constants/auth';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { logError } from '@/lib/log';
import { toSafeUserMessage } from '@/lib/errors';
import type { AuthError, Session, User } from '@supabase/supabase-js';

export function cleanUsername(value: string) {
  return value.trim().replace(/^@+/, '').replace(/\s+/g, '_').toLowerCase();
}

export function normalizeAuthEmail(value?: string | string[] | null) {
  const raw = Array.isArray(value) ? value[0] : value;
  return String(raw ?? '').trim().toLowerCase();
}

export function normalizeOtpToken(value: string) {
  return value.replace(/\D/g, '').trim();
}

export function isEmailNotConfirmedError(message?: string | null, code?: string | null) {
  const text = (message ?? '').toLowerCase();
  const normalizedCode = (code ?? '').toLowerCase();
  return text.includes('email not confirmed') || normalizedCode === 'email_not_confirmed';
}

function isExpectedAuthInputError(message: string) {
  const text = message.toLowerCase();
  return (
    text.includes('invalid login') ||
    text.includes('invalid otp') ||
    text.includes('token has expired') ||
    text.includes('token is invalid') ||
    text.includes('email link is invalid') ||
    text.includes('email not confirmed') ||
    text.includes('already registered') ||
    text.includes('already been registered') ||
    text.includes('rate limit') ||
    text.includes('too many') ||
    text.includes('user not found') ||
    text.includes('unable to find')
  );
}

export function mapAuthError(message?: string | null) {
  const text = (message ?? '').toLowerCase();
  if (message && !isExpectedAuthInputError(message)) logError('auth', message);
  if (!text) return 'Something went wrong. Try again.';
  if (
    text.includes('token has expired') ||
    text.includes('token is invalid') ||
    text.includes('invalid otp') ||
    text.includes('email link is invalid')
  ) {
    return `That code no longer works. Tap Resend, wait for a new email, then enter only the ${EMAIL_OTP_LENGTH}-digit number — do not open any links in the email.`;
  }
  if (text.includes('invalid login')) return 'Check your email and password, then try again.';
  if (text.includes('already registered') || text.includes('already been registered')) {
    return 'That email already has a Worldgist account. Log in instead.';
  }
  if (text.includes('email not confirmed')) return 'Confirm your email first. We sent a code to your inbox.';
  if (text.includes('password should be') || text.includes('weak password')) {
    return 'Use a password with at least 6 characters.';
  }
  if (text.includes('rate limit') || text.includes('too many')) {
    return 'Too many tries. Wait a moment, then try again.';
  }
  if (text.includes('user not found') || text.includes('unable to find')) {
    return 'No Worldgist account matches that email or username.';
  }
  return toSafeUserMessage(message, 'Something went wrong. Try again.');
}

type VerifyEmailOtpResult = {
  data: { user: User | null; session: Session | null } | null;
  error: AuthError | null;
};

const SIGNUP_OTP_TYPES = ['signup', 'email'] as const;

function isOtpChannelMismatch(message?: string | null) {
  const text = (message ?? '').toLowerCase();
  return (
    text.includes('invalid') ||
    text.includes('expired') ||
    text.includes('token') ||
    text.includes('otp')
  );
}

/** Signup confirmation OTPs may verify as `signup` or `email` depending on GoTrue version. */
export async function verifySignupEmailOtp(
  email: string,
  token: string,
): Promise<VerifyEmailOtpResult> {
  const normalizedEmail = normalizeAuthEmail(email);
  const normalizedToken = normalizeOtpToken(token);
  if (!normalizedEmail.includes('@')) {
    return {
      data: null,
      error: { message: 'Missing email address.', name: 'AuthApiError', status: 400 } as AuthError,
    };
  }
  if (normalizedToken.length !== EMAIL_OTP_LENGTH) {
    return {
      data: null,
      error: {
        message: `Enter the ${EMAIL_OTP_LENGTH}-digit code from your email.`,
        name: 'AuthApiError',
        status: 400,
      } as AuthError,
    };
  }

  let lastError: AuthError | null = null;
  for (const type of SIGNUP_OTP_TYPES) {
    const result = await supabase.auth.verifyOtp({
      email: normalizedEmail,
      token: normalizedToken,
      type,
    });
    if (!result.error) return result;
    lastError = result.error;
    if (!isOtpChannelMismatch(result.error.message)) break;
  }

  return { data: null, error: lastError };
}

export async function resendSignupEmailOtp(email: string) {
  const normalizedEmail = normalizeAuthEmail(email);
  if (!normalizedEmail.includes('@')) {
    return {
      error: { message: 'Missing email address.', name: 'AuthApiError', status: 400 } as AuthError,
    };
  }
  return supabase.auth.resend({ type: 'signup', email: normalizedEmail });
}

export async function resolveLoginEmail(identifier: string) {
  const value = identifier.trim();
  if (!value) return null;
  if (value.includes('@')) return value.toLowerCase();
  const username = cleanUsername(value);
  const { data, error } = await supabase.rpc('email_for_username', { u: username });
  if (error || !data) return null;
  return String(data);
}

export type SignupAvailability = {
  usernameTaken: boolean;
  emailTaken: boolean;
  phoneTaken: boolean;
};

export async function checkSignupAvailability(input: {
  username?: string;
  email?: string;
  phone?: string;
}): Promise<SignupAvailability> {
  const username = input.username ? cleanUsername(input.username) : '';
  const email = input.email?.trim().toLowerCase() ?? '';
  const phone = input.phone?.trim() ?? '';

  const { data, error } = await supabase.rpc('signup_lookup', {
    p_username: username || null,
    p_email: email.includes('@') ? email : null,
    p_phone: phone || null,
  });

  if (!error && data && typeof data === 'object') {
    const row = data as {
      username_taken?: boolean;
      email_taken?: boolean;
      phone_taken?: boolean;
    };
    return {
      usernameTaken: Boolean(row.username_taken),
      emailTaken: Boolean(row.email_taken),
      phoneTaken: Boolean(row.phone_taken),
    };
  }

  if (error) logError('auth', error, { action: 'signup_lookup' });

  const usernameHit = username
    ? await supabase.from('profiles').select('id').ilike('username', username).maybeSingle()
    : null;
  if (usernameHit?.error) logError('database', usernameHit.error, { action: 'username_lookup' });

  return {
    usernameTaken: Boolean(usernameHit?.data),
    emailTaken: false,
    phoneTaken: false,
  };
}

export async function usernameIsTaken(username: string) {
  const result = await checkSignupAvailability({ username });
  return result.usernameTaken;
}

export { isSupabaseConfigured, supabase };
