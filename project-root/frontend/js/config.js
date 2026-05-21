/**
 * js/config.js
 * Centralised configuration — reads user-supplied API keys from
 * sessionStorage (cleared on tab close) with localStorage fallback.
 * Keys are NEVER sent to any server other than their own provider.
 */

const STORAGE_PREFIX = 'nexus_';

/**
 * All user-configurable keys.
 * Each entry: { key, label, required, placeholder, link }
 */
export const API_KEY_SCHEMA = [
  // ── LLM Providers ────────────────────────────────────
  {
    section: 'LLM Providers',
    fields: [
      {
        key:         'openrouter_key',
        label:       'OpenRouter API Key',
        placeholder: 'sk-or-v1-…',
        required:    false,
        link:        'https://openrouter.ai/keys',
        hint:        'Primary LLM provider — supports 200+ models',
      },
      {
        key:         'gemini_key',
        label:       'Google Gemini API Key',
        placeholder: 'AIza…',
        required:    false,
        link:        'https://aistudio.google.com/app/apikey',
        hint:        'Secondary fallback — free tier available',
      },
      {
        key:         'hf_token',
        label:       'HuggingFace Token',
        placeholder: 'hf_…',
        required:    false,
        link:        'https://huggingface.co/settings/tokens',
        hint:        'Final fallback — Mistral-7B used',
      },
    ],
  },
  // ── Database ──────────────────────────────────────────
  {
    section: 'Database',
    fields: [
      {
        key:         'supabase_url',
        label:       'Supabase Project URL',
        placeholder: 'https://xxx.supabase.co',
        required:    true,
        link:        'https://supabase.com/dashboard',
        hint:        'Found in Project Settings → API',
      },
      {
        key:         'supabase_anon_key',
        label:       'Supabase Anon Key',
        placeholder: 'eyJhbGciOiJIUzI1NiIs…',
        required:    true,
        link:        'https://supabase.com/dashboard',
        hint:        'Public anon key — safe for browser',
      },
      {
        key:         'turso_url',
        label:       'Turso Database URL',
        placeholder: 'libsql://xxx.turso.io',
        required:    false,
        link:        'https://app.turso.tech',
        hint:        'For interaction analytics (optional)',
      },
      {
        key:         'turso_token',
        label:       'Turso Auth Token',
        placeholder: 'eyJhbGciOiJFZERTQSIs…',
        required:    false,
        link:        'https://app.turso.tech',
        hint:        'Required if Turso URL is set',
      },
    ],
  },
  // ── Personalization ───────────────────────────────────
  {
    section: 'Personalization',
    fields: [
      {
        key:         'calming_video_url',
        label:       'Calming Video URL',
        placeholder: 'https://www.youtube.com/watch?v=…',
        required:    false,
        link:        null,
        hint:        'Shown during crisis moments — YouTube or Vimeo',
      },
    ],
  },
];

// ── Storage helpers ──────────────────────────────────────────

export function saveKey(key, value) {
  if (!value) return;
  // Prefer sessionStorage (cleared on tab close) for secrets
  sessionStorage.setItem(STORAGE_PREFIX + key, value);
  // Also save non-secret config in localStorage for persistence
  if (['calming_video_url', 'supabase_url'].includes(key)) {
    localStorage.setItem(STORAGE_PREFIX + key, value);
  }
}

export function getKey(key) {
  return (
    sessionStorage.getItem(STORAGE_PREFIX + key) ||
    localStorage.getItem(STORAGE_PREFIX + key) ||
    ''
  );
}

export function saveAllKeys(keyMap) {
  Object.entries(keyMap).forEach(([k, v]) => saveKey(k, v));
}

export function getAllKeys() {
  const result = {};
  API_KEY_SCHEMA.forEach(section => {
    section.fields.forEach(({ key }) => {
      result[key] = getKey(key);
    });
  });
  return result;
}

export function clearAllKeys() {
  API_KEY_SCHEMA.forEach(section => {
    section.fields.forEach(({ key }) => {
      sessionStorage.removeItem(STORAGE_PREFIX + key);
      localStorage.removeItem(STORAGE_PREFIX + key);
    });
  });
}

export function keysConfigured() {
  const keys = getAllKeys();
  return !!(keys.supabase_url && keys.supabase_anon_key);
}

export function hasLLMKey() {
  const keys = getAllKeys();
  return !!(keys.openrouter_key || keys.gemini_key || keys.hf_token);
}

// ── Backend base URL ─────────────────────────────────────────

export function getApiBase() {
  // In production, change to your deployed backend URL
  return window.__NEXUS_API__ || 'http://localhost:8000';
}

// ── YouTube embed helper ─────────────────────────────────────

export function toYouTubeEmbed(url) {
  if (!url) return null;
  try {
    const u = new URL(url);
    let videoId = null;
    if (u.hostname.includes('youtu.be')) {
      videoId = u.pathname.slice(1);
    } else if (u.hostname.includes('youtube.com')) {
      videoId = u.searchParams.get('v');
    }
    if (videoId) return `https://www.youtube.com/embed/${videoId}?autoplay=1&loop=1&playlist=${videoId}&controls=0`;
  } catch (_) {}
  return url; // Return as-is for non-YouTube
}