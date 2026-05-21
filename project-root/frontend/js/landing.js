// js/landing.js — minimal landing page script
import { keysConfigured } from './config.js';
import { getSession } from './auth.js';

(async () => {
  // If already logged in with keys → go straight to dashboard
  if (keysConfigured()) {
    const session = await getSession().catch(() => null);
    if (session) window.location.href = 'pages/dashboard.html';
  }

  // Smooth scroll for anchor links
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => {
      e.preventDefault();
      document.querySelector(a.getAttribute('href'))?.scrollIntoView({ behavior:'smooth' });
    });
  });
})();