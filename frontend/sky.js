/* SKYVERSE shared navigation bar. Load this at the END of <body> on every page. */
(() => {
  'use strict';
  if (window.SkyNav) return;

  const APP  = window.SKY_APP_URL  || 'sky.html';    // where the app page lives
  const HOME = window.SKY_HOME_URL || 'index.html';  // where the logo goes
  const NAV = [['home','Home','home'],['book','Book Flights','plane'],['explore','Explore','compass'],['status','Flight Status','radio'],['trips','My Trips','brief'],['offers','Offers','tag']];
  const SHORT = { book:'Book', status:'Status', trips:'Trips' };
  const ICONS = {
    home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
    plane:'<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
    compass:'<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
    radio:'<circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/>',
    brief:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    tag:'<path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1"/>'
  };
  const icon = n => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
  const link = (v, l, i, short) => `<a href="${v === 'home' ? HOME : APP + '#' + v}" data-nav="${v}">${icon(i)}<span>${short ? (SHORT[v] || l) : l}</span></a>`;

  const SkyNav = { onAccount: null, setActive, refresh };
  window.SkyNav = SkyNav;

  let header, tabbar, meBtn, themeBtn, pending = null;

  function build() {
    if (!document.querySelector('link[href*="fonts.googleapis.com/css2?family=Playfair"]') && !document.querySelector('link[data-sk-fonts]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.setAttribute('data-sk-fonts', '');
      l.href = 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Playfair+Display:wght@500;600;700&display=swap';
      document.head.appendChild(l);
    }
    header = document.createElement('header');
    header.className = 'sk-top';
    header.innerHTML = `<div class="sk-in">
      <a class="sk-brand" href="${HOME}" aria-label="SKYVERSE home"><i>✦</i>SKYVERSE</a>
      <nav class="sk-nav" aria-label="Primary">${NAV.map(n => link(n[0], n[1], n[2], false)).join('')}</nav>
      <div class="sk-tools">
        <button class="sk-icon" type="button" data-sk="theme" aria-label="Switch light or dark theme">☀</button>
        <button class="sk-me" type="button" data-sk="me">Sign in</button>
      </div></div>`;
    tabbar = document.createElement('nav');
    tabbar.className = 'sk-tabbar';
    tabbar.setAttribute('aria-label', 'Primary mobile');
    tabbar.innerHTML = NAV.map(n => link(n[0], n[1], n[2], true)).join('');

    // Put the new bar exactly where the old header was; otherwise at the top of <body>.
    const old = document.querySelector('.topbar');
    if (old && old.parentNode) old.parentNode.insertBefore(header, old); else document.body.insertBefore(header, document.body.firstChild);
    document.body.appendChild(tabbar);
    document.body.classList.add('sk-on');

    themeBtn = header.querySelector('[data-sk=theme]');
    meBtn = header.querySelector('[data-sk=me]');
    themeBtn.onclick = toggleTheme;
    meBtn.onclick = openAccount;
    new MutationObserver(glyph).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    glyph(); refresh(); patchAPI();
    addEventListener('load', patchAPI);
    if (pending) setActive(pending);
    else if (/(^|\/)(index\.html)?$/.test(location.pathname)) setActive('home');   // on the front page, highlight Home
  }

  function glyph() { if (themeBtn) themeBtn.textContent = document.body.classList.contains('dark') ? '☀' : '☾'; }
  function toggleTheme() {
    const old = document.getElementById('themeToggle');           // the main page's own toggle (keeps its logic)
    if (old) { old.click(); return; }
    const dark = !document.body.classList.contains('dark');
    document.body.classList.toggle('dark', dark);
    try { localStorage.setItem('sky_dark', JSON.stringify(dark)); } catch {}
  }
  function openAccount() {
    if (typeof SkyNav.onAccount === 'function') return SkyNav.onAccount();
    const old = document.getElementById('loginBtn') || document.getElementById('profileBtn'); // main page's login modal
    if (old) old.click(); else location.href = APP + '#trips';
  }
  function readUser() { try { return JSON.parse(localStorage.getItem('sky_user')); } catch { return null; } }
  function refresh() {
    if (!meBtn) return;
    const u = localStorage.getItem('sky_token') ? readUser() : null;
    meBtn.classList.toggle('has', !!u);
    meBtn.textContent = u ? (String(u.name || '?').trim().charAt(0).toUpperCase() || '?') : 'Sign in';
    meBtn.setAttribute('aria-label', u ? 'Account menu' : 'Sign in');
  }
  function patchAPI() {           // refresh the avatar whenever api.js signs in or out
    try {
      if (typeof API === 'undefined' || !API || API.__sk) return;
      ['saveSession', 'logout'].forEach(k => { const f = API[k]; if (typeof f === 'function') API[k] = function (...a) { const r = f.apply(this, a); refresh(); return r; }; });
      API.__sk = true;
    } catch {}
  }
  function setActive(v) {
    if (!header) { pending = v; return; }
    document.querySelectorAll('.sk-nav a,.sk-tabbar a').forEach(a => a.dataset.nav === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  }

  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();