/**
 * js/auth.js
 * Supabase authentication — sign in, sign up, session, logout.
 * Supabase client is initialised lazily from user-supplied keys.
 */

import { getKey, keysConfigured } from './config.js';

let _supabase = null;

function getSupabase() {
  if (_supabase) return _supabase;
  const url = getKey('supabase_url');
  const key = getKey('supabase_anon_key');
  if (!url || !key) throw new Error('Supabase not configured. Please set up your API keys first.');
  _supabase = supabase.createClient(url, key);
  return _supabase;
}

// Reset client when keys change
export function resetSupabaseClient() { _supabase = null; }

// ── Session ──────────────────────────────────────────────────

export async function getSession() {
  try {
    const sb = getSupabase();
    const { data: { session } } = await sb.auth.getSession();
    return session;
  } catch (_) { return null; }
}

export async function getUser() {
  const session = await getSession();
  return session?.user ?? null;
}

// ── Route guard — call on every protected page ───────────────

export async function requireAuth(redirectTo = '../pages/login.html') {
  if (!keysConfigured()) {
    window.location.href = '../pages/setup.html';
    return null;
  }
  const user = await getUser();
  if (!user) {
    window.location.href = redirectTo;
    return null;
  }
  return user;
}

// ── Sign up ──────────────────────────────────────────────────

export async function signUp(email, password) {
  const sb = getSupabase();
  const { data, error } = await sb.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}

// ── Sign in ──────────────────────────────────────────────────

export async function signIn(email, password) {
  const sb = getSupabase();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

// ── Sign out ─────────────────────────────────────────────────

export async function signOut() {
  try {
    const sb = getSupabase();
    await sb.auth.signOut();
  } catch (_) {}
  // Clear client so it re-initialises on next login
  _supabase = null;
  window.location.href = '../pages/login.html';
}

// ── GDPR: Delete account data ────────────────────────────────

export async function deleteMyData(userId) {
  const sb   = getSupabase();
  const base = (await import('./config.js')).getApiBase();
  const session = await getSession();
  const res = await fetch(`${base}/api/user/delete`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session?.access_token}`,
    },
    body: JSON.stringify({ user_id: userId }),
  });
  if (!res.ok) throw new Error('Failed to delete data');
  await sb.auth.signOut();
  window.location.href = '../index.html';
}

// ── Export user data ─────────────────────────────────────────

export async function exportMyData(userId) {
  const base    = (await import('./config.js')).getApiBase();
  const session = await getSession();
  const res = await fetch(`${base}/api/user/export/${userId}`, {
    headers: { 'Authorization': `Bearer ${session?.access_token}` },
  });
  if (!res.ok) throw new Error('Export failed');
  const blob = await res.blob();
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = 'nexus-my-data.json'; a.click();
  URL.revokeObjectURL(url);
}

// ── Auth state listener ──────────────────────────────────────

export function onAuthChange(callback) {
  try {
    const sb = getSupabase();
    sb.auth.onAuthStateChange((_event, session) => callback(session?.user ?? null));
  } catch (_) {}
}