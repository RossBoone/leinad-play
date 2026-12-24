// Raw Spoon Labs: a single GA4 page view and a project-launch event.
// Shared Raw Spoon Labs property; host and page path identify each project.
(() => {
  'use strict';
  const id = 'G-X4027QCGPY';
  const allowedHosts = new Set(['rossboone.github.io']);
  const loc = new URL(window.location.href);
  if (!/^G-[A-Z0-9]+$/.test(id) || !allowedHosts.has(loc.hostname)) return;
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  if (loc.pathname !== '/leinad-play/' && loc.pathname !== '/leinad-play/index.html') return;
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
  window.gtag('event', 'page_view', { send_to: id, page_location: page.href, page_referrer: referrer, page_title: 'Neighborhood Atlas' });
  document.head.appendChild(tag);
})();
