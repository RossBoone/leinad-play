// Raw Spoon Labs: a single GA4 page view and control interactions.
// Shared Raw Spoon Labs property; host and page path identify each project.
(() => {
  'use strict';
  const id = 'G-X4027QCGPY';
  const allowedHosts = new Set(['rossboone.github.io']);
  const loc = new URL(window.location.href);
  if (!/^G-[A-Z0-9]+$/.test(id) || !allowedHosts.has(loc.hostname)) return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  const titles = new Map([
    ['/leinad-play/roevas-cove/', 'Roeva’s Cove'],
    ['/leinad-play/perfect-10/', 'Perfect 10'],
    ['/leinad-play/pixelkin/', 'Pixelkin'],
  ]);
  const title = titles.get(loc.pathname.replace(/index\.html$/, ''));
  if (!title) return;
  if (loc.searchParams.has('key') || loc.searchParams.has('token')) return;
  if (window.__rawSpoonLabsAnalyticsStarted) return;
  window.__rawSpoonLabsAnalyticsStarted = true;
  const page = new URL(loc.pathname, loc.origin);
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id']) {
    const value = loc.searchParams.get(key);
    if (value && /^[A-Za-z0-9 _.-]{1,100}$/.test(value)) page.searchParams.set(key, value);
  }
  let referrer = '';
  try { if (document.referrer) referrer = new URL(document.referrer).origin; } catch (_) {}
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  const tag = document.createElement('script');
  tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  tag.async = true;
  window.gtag('js', new Date());
  window.gtag('config', id, { send_page_view: false, page_location: page.href, page_referrer: referrer, allow_google_signals: false, allow_ad_personalization_signals: false });
  window.gtag('event', 'page_view', { send_to: id, page_location: page.href, page_referrer: referrer, page_title: title });
  document.head.appendChild(tag);

  // Only count time after a game input. Never transmit key codes, coordinates or form values.
  let lastInput = null, creditedUntil = 0, timer = null;
  function flush(stop = false) {
    if (lastInput === null) return;
    const now = performance.now();
    const end = Math.min(now, lastInput + 30000);
    const elapsed = Math.floor(end - creditedUntil);
    if (elapsed > 0) {
      window.gtag('event', 'game_play_time', {
        send_to: id, page_location: page.href, value: elapsed / 1000, transport_type: 'beacon'
      });
      creditedUntil += elapsed;
    }
    if (stop || now >= lastInput + 30000) {
      clearInterval(timer);
      timer = lastInput = null;
    }
  }
  function activity() {
    if (document.hidden || !document.hasFocus()) return;
    const now = performance.now();
    if (lastInput !== null && now >= lastInput + 30000) flush(true);
    if (lastInput === null) {
      creditedUntil = now;
      timer = setInterval(() => flush(document.hidden || !document.hasFocus()), 15000);
    }
    lastInput = now;
  }
  window.addEventListener('blur', () => flush(true));
  window.addEventListener('pagehide', () => flush(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(true); });
  document.addEventListener('keydown', event => {
    if (!event.isTrusted || event.ctrlKey || event.altKey || event.metaKey ||
        event.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if (/^(Arrow(Left|Right|Up|Down)|Key[WASDEF]|Space|Enter)$/.test(event.code)) activity();
  }, true);
  document.addEventListener('pointerdown', event => {
    if (event.isTrusted && event.target.closest?.('canvas,button:enabled,[role="button"]')) activity();
  }, true);
  document.addEventListener('pointermove', event => {
    if (event.isTrusted && event.buttons && event.target.closest?.('canvas')) activity();
  }, true);

  // Record deliberate control interactions without capturing texts, form values or user IDs.
  const trackControl = (event, actionType) => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    let control;
    if (actionType === 'control_click') {
      control = event.target.closest('button, canvas, a[href], [role="button"], input[type="checkbox"], input[type="radio"]');
      if (!control || control.matches(':disabled,[aria-disabled="true"]')) return;
      if (control.matches('a[href]')) {
        try { if (new URL(control.href, loc.origin).origin !== loc.origin) return; } catch (_) { return; }
      }
    } else {
      control = event.target.closest('select, input[type="range"], input[type="number"]');
      if (!control || control.matches(':disabled,[aria-disabled="true"]')) return;
    }
    activity();
    window.gtag('event', 'labs_interaction', { send_to: id, page_location: page.href, action_type: actionType, transport_type: 'beacon' });
  };
  document.addEventListener('click', event => trackControl(event, 'control_click'), true);
  document.addEventListener('change', event => trackControl(event, 'control_change'), true);
})();
