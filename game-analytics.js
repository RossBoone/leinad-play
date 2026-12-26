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
    window.gtag('event', 'labs_interaction', { send_to: id, page_location: page.href, action_type: actionType, transport_type: 'beacon' });
  };
  document.addEventListener('click', event => trackControl(event, 'control_click'), true);
  document.addEventListener('change', event => trackControl(event, 'control_change'), true);
})();
