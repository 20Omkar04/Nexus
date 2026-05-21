/**
 * js/chat.js
 * Chat interface — message rendering, API calls, state-summary pattern.
 * Keeps only last 3 turns in memory; older turns summarised server-side.
 */

import { api } from './api.js';
import { isCrisis, showCrisis } from './crisis.js';

let _userId   = null;
let _isTyping = false;

// ── Initialise ────────────────────────────────────────────────

export function initChat(userId) {
  _userId = userId;

  const input  = document.getElementById('chat-input');
  const sendBtn= document.getElementById('send-btn');

  // Auto-resize textarea
  input?.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 140) + 'px';
  });

  // Enter to send (Shift+Enter = newline)
  input?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  });

  sendBtn?.addEventListener('click', handleSend);

  appendWelcome();
}

// ── Welcome message ───────────────────────────────────────────

function appendWelcome() {
  const greetings = [
    "Hello. I'm Sage, your recovery companion. This is a private, judgment-free space — what's on your mind today?",
    "Welcome back. I'm here with you. Take your time — wherever you are right now is exactly the right place to start.",
    "Good to be with you. Recovery isn't linear, and that's okay. What would feel helpful to explore today?",
  ];
  appendMessage('assistant', greetings[Math.floor(Math.random() * greetings.length)]);
}

// ── Send handler ──────────────────────────────────────────────

async function handleSend() {
  if (_isTyping) return;
  const input = document.getElementById('chat-input');
  const text  = input?.value?.trim();
  if (!text) return;

  // Client-side crisis check first (zero latency)
  if (isCrisis(text)) {
    appendMessage('user', text);
    input.value = '';
    input.style.height = 'auto';
    showCrisis();
    return;
  }

  appendMessage('user', text);
  input.value = '';
  input.style.height = 'auto';
  setTyping(true);

  try {
    const result = await api.chat({
      user_id: _userId,
      message: text,
    });

    setTyping(false);

    if (result.type === 'CRISIS_ALERT') {
      appendMessage('assistant', result.content);
      showCrisis();
      return;
    }

    appendMessage('assistant', result.content);

  } catch (err) {
    setTyping(false);
    appendMessage('assistant',
      "I'm having a brief technical moment — take a slow breath. I'll be here when you're ready.");
    console.error('Chat error:', err);
  } finally {
    document.getElementById('send-btn').disabled = false;
    input.focus();
  }
}

// ── Message rendering ─────────────────────────────────────────

export function appendMessage(role, content) {
  const container = document.getElementById('chat-messages');
  if (!container) return;

  const wrap   = document.createElement('div');
  wrap.className = `message ${role}`;

  const time = new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });

  wrap.innerHTML = `
    <div class="message-bubble">${escHtml(content)}</div>
    <div class="message-time">${time}</div>
  `;

  // Insert before typing indicator if present
  const typing = document.getElementById('typing-bubble');
  if (typing) container.insertBefore(wrap, typing);
  else        container.appendChild(wrap);

  container.scrollTop = container.scrollHeight;
}

// ── Typing indicator ──────────────────────────────────────────

function setTyping(visible) {
  _isTyping = visible;
  const btn    = document.getElementById('send-btn');
  const bubble = document.getElementById('typing-bubble');
  const container = document.getElementById('chat-messages');

  if (btn) btn.disabled = visible;
  if (bubble) {
    bubble.classList.toggle('visible', visible);
    if (visible && container) container.scrollTop = container.scrollHeight;
  }
}

// ── Utils ─────────────────────────────────────────────────────

function escHtml(str) {
  return String(str)
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;').replace(/\n/g,'<br>');
}