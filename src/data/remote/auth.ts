import { isLikelyNetworkError } from '../local/syncQueue';
import { supabase } from './supabaseClient';

export const OWNER_EMAIL = 'amansahcbr@gmail.com';
const LOCAL_HASH_KEY = 'garage_owner_pw_hash_v1';

async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(password);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return password;
}

async function saveLocalPasswordHash(password: string): Promise<void> {
  try {
    const hash = await hashPassword(password);
    localStorage.setItem(LOCAL_HASH_KEY, hash);
  } catch {
    // Ignore storage errors
  }
}

async function matchesLocalPasswordHash(password: string): Promise<boolean> {
  try {
    const stored = localStorage.getItem(LOCAL_HASH_KEY);
    if (!stored) return false;
    const hash = await hashPassword(password);
    return stored === hash;
  } catch {
    return false;
  }
}

export async function hasActiveSession(): Promise<boolean> {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

export function onAuthStateChanged(
  callback: (authenticated: boolean, event?: string) => void,
): () => void {
  if (!supabase) return () => {};
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange((event, session) => {
    callback(Boolean(session), event);
  });
  return () => subscription.unsubscribe();
}

export async function signInWithOwnerPassword(password: string): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  if (!password) {
    throw new Error('Please enter your password.');
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: OWNER_EMAIL,
    password,
  });

  if (error) {
    throw new Error(error.message || 'Incorrect password.');
  }

  await saveLocalPasswordHash(password);
}

export async function verifyOwnerPassword(password: string): Promise<boolean> {
  if (!password) return false;

  if (!supabase || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return matchesLocalPasswordHash(password);
  }

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: OWNER_EMAIL,
      password,
    });
    if (error) {
      if (isLikelyNetworkError(error)) {
        return matchesLocalPasswordHash(password);
      }
      return false;
    }
    await saveLocalPasswordHash(password);
    return true;
  } catch (err) {
    if (isLikelyNetworkError(err)) {
      return matchesLocalPasswordHash(password);
    }
    return false;
  }
}

export async function sendPasswordResetLink(): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }

  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { error } = await supabase.auth.resetPasswordForEmail(OWNER_EMAIL, {
    redirectTo,
  });

  if (error) {
    throw new Error(error.message || 'Failed to send password reset link.');
  }
}

export async function updateOwnerPassword(newPassword: string): Promise<void> {
  if (!supabase) {
    throw new Error('Supabase client is not configured.');
  }
  if (newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters.');
  }

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    throw new Error(error.message || 'Failed to update password.');
  }

  await saveLocalPasswordHash(newPassword);
}

export async function signOutDevice(): Promise<void> {
  try {
    localStorage.removeItem(LOCAL_HASH_KEY);
  } catch {
    // Ignore storage errors
  }
  if (supabase) {
    await supabase.auth.signOut();
  }
}
