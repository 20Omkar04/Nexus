/**
 * js/api.js
 * Typed fetch wrapper — attaches Supabase JWT to every request.
 * All backend calls go through here.
 */

import { getKey } from './config.js';

// Convert a Unicode string safely to a Base64 string
function safeBtoa(str) {
  try {
    // Standard web-safe approach for Unicode text in modern browsers
    const bytes = new TextEncoder().encode(str);
    const binString = String.fromCodePoint(...bytes);
    return btoa(binString);
  } catch (err) {
    console.error('Failed to encode API keys safely:', err);
    return '';
  }
}

async function getToken() {
  // REMOVED local cache variable. Let the Supabase auth client handle 
  // caching and token-refresh internal logic dynamically.
  const { getSession: gs } = await import('./auth.js');
  const session = await gs();
  return session?.access_token ?? null;
}

function getBase() {
  return window?.__NEXUS_API__ || 'http://localhost:8000'; 
}

async function request(method, path, body = null) {
  const token = await getToken();
  const headers = { 'Content-Type': 'application/json' };
  
  if (token) headers['Authorization'] = `Bearer ${token}`;

  // Pass user API keys in a custom header (backend reads & never stores them)
  const keys = {
    openrouter_key: getKey('openrouter_key'),
    gemini_key:     getKey('gemini_key'),
    hf_token:       getKey('hf_token'),
    turso_url:      getKey('turso_url'),
    turso_token:    getKey('turso_token'),
  };
  
  // Safe Unicode Base64 encoding
  headers['X-Nexus-Keys'] = safeBtoa(JSON.stringify(keys));

  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${getBase()}${path}`, opts);

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || `Request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  // ── Chat ────────────────────────────────────────────────────
  chat:    (body)    => request('POST', '/api/chat', body),

  // ── Metrics ─────────────────────────────────────────────────
  metrics: (userId)  => request('GET',  `/api/metrics/${userId}`),
  analyseText: (body)=> request('POST', '/api/metrics/analyse-text', body),

  // ── Survey ──────────────────────────────────────────────────
  survey:  (body)    => request('POST', '/api/survey', body),
  getSurveys: (userId) => request('GET', `/api/survey/${userId}`),

  // ── Stories ─────────────────────────────────────────────────
  stories:      ()    => request('GET',  '/api/stories'),
  submitStory:  (b)   => request('POST', '/api/stories', b),
  upvoteStory:  (id)  => request('POST', `/api/stories/${id}/upvote`),

  // ── GDPR ────────────────────────────────────────────────────
  deleteUser:   (uid) => request('DELETE', '/api/user/delete', { user_id: uid }),
  exportUser:   (uid) => request('GET', `/api/user/export/${uid}`),

  // ── Health ──────────────────────────────────────────────────
  health:  () => request('GET', '/health'),
};