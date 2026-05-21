/**
 * js/crisis.js
 * Client-side crisis detection and grounding overlay.
 * Works as a first-pass filter before the backend safety circuit.
 */

import { getKey, toYouTubeEmbed } from './config.js';

const CRISIS_RE = /\b(suicide|kill\s+myself|end\s+my\s+life|self[\s\-]?harm|overdose|want\s+to\s+die|hurt\s+myself|not\s+worth\s+living|give\s+up\s+on\s+life|die\s+tonight)\b/i;

const GROUNDING_STEPS = [
  { emoji: '👁️', text: 'Name 5 things you can see right now.' },
  { emoji: '✋', text: 'Touch something near you — notice its texture.' },
  { emoji: '👂', text: 'Listen for 3 distinct sounds.' },
  { emoji: '🌬️', text: 'Take a slow breath in for 4 counts, out for 6.' },
  { emoji: '💙', text: 'You are safe in this moment. This will pass.' },
];

const HOTLINES = [
  { label: '🇺🇸 988 (US)',    number: '988' },
  { label: '🌍 Crisis Text',  number: 'Text HOME to 741741' },
  { label: '🇬🇧 116 123 (UK)',number: '116 123' },
  { label: '🇮🇳 iCall',       number: '9152987821' },
  { label: '🇦🇺 Lifeline',    number: '13 11 14' },
];

export function isCrisis(text) {
  return CRISIS_RE.test(text);
}

export function buildCrisisOverlay() {
  if (document.getElementById('crisis-overlay')) return;

  const videoUrl = getKey('calming_video_url');
  const embedUrl = toYouTubeEmbed(videoUrl);

  const overlay = document.createElement('div');
  overlay.id = 'crisis-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Crisis support');

  overlay.innerHTML = `
    <h1 class="crisis-title">You Are Not Alone 🌙</h1>
    <p class="crisis-sub">
      I'm really glad you're still here. Please reach out to someone right now —
      they want to hear from you.
    </p>

    <div class="crisis-hotlines">
      ${HOTLINES.map(h => `<span class="hotline-pill">${h.label}: <strong>${h.number}</strong></span>`).join('')}
    </div>

    ${embedUrl ? `
    <div class="crisis-video">
      <iframe src="${embedUrl}" allow="autoplay; encrypted-media" allowfullscreen
              title="Calming video"></iframe>
    </div>` : ''}

    <div class="crisis-grounding glass">
      <h3>5-4-3-2-1 Grounding Exercise</h3>
      <ul class="grounding-steps">
        ${GROUNDING_STEPS.map(s => `
          <li><span>${s.emoji}</span><span>${s.text}</span></li>
        `).join('')}
      </ul>
    </div>

    <button class="btn-ghost" onclick="document.getElementById('crisis-overlay').classList.remove('visible')">
      I'm feeling a little steadier — return to chat
    </button>
  `;

  document.body.appendChild(overlay);
}

export function showCrisis() {
  buildCrisisOverlay();
  const overlay = document.getElementById('crisis-overlay');
  overlay.classList.add('visible');
  overlay.focus();
}

export function hideCrisis() {
  const overlay = document.getElementById('crisis-overlay');
  if (overlay) overlay.classList.remove('visible');
}